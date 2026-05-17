import type {
  CreateFlashcardSetRequest,
  Flashcard,
  FlashcardFace,
  FlashcardSet,
  UpdateFlashcardSetRequest,
} from "../../../../core/types";
import { prismaClient } from "../lib/prisma-client";
import { SERVICE_ERRORS } from "../constants";

type PrismaFlashcardRecord = {
  id: string;
  setId: string;
  faces: unknown;
  order: number;
};

type PrismaFlashcardSetRecord = {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  owner?: { name: string } | null;
  cards: PrismaFlashcardRecord[];
  createdAt: Date;
  updatedAt: Date;
};

function parseFaces(raw: unknown): FlashcardFace[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (f): f is FlashcardFace =>
      f !== null &&
      typeof f === "object" &&
      typeof (f as Record<string, unknown>).label === "string" &&
      typeof (f as Record<string, unknown>).content === "string"
  );
}

function mapCard(card: PrismaFlashcardRecord): Flashcard {
  return { id: card.id, setId: card.setId, faces: parseFaces(card.faces), order: card.order };
}

function mapSet(set: PrismaFlashcardSetRecord): FlashcardSet {
  return {
    id: set.id,
    title: set.title,
    description: set.description,
    ownerId: set.ownerId,
    ownerName: set.owner?.name,
    cards: set.cards.map(mapCard),
    createdAt: set.createdAt.toISOString(),
    updatedAt: set.updatedAt.toISOString(),
  };
}

function normalizeFaces(faces: FlashcardFace[]): FlashcardFace[] {
  return faces.map((f) => ({ label: f.label.trim(), content: f.content.trim() }));
}

export class FlashcardService {
  async getAllSets(q?: string): Promise<FlashcardSet[]> {
    const where = q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" as const } },
            { description: { contains: q, mode: "insensitive" as const } },
            { owner: { name: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : undefined;

    const sets = await prismaClient.flashcardSet.findMany({
      where,
      include: {
        cards: { orderBy: { order: "asc" } },
        owner: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return (sets as unknown as PrismaFlashcardSetRecord[]).map(mapSet);
  }

  async getAllSetsForUser(userId: string): Promise<FlashcardSet[]> {
    const sets = await prismaClient.flashcardSet.findMany({
      where: { ownerId: userId },
      include: {
        cards: { orderBy: { order: "asc" } },
        owner: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return (sets as unknown as PrismaFlashcardSetRecord[]).map(mapSet);
  }

  async getSetById(setId: string): Promise<FlashcardSet | null> {
    const set = await prismaClient.flashcardSet.findUnique({
      where: { id: setId },
      include: { cards: { orderBy: { order: "asc" } } },
    });
    if (!set) return null;
    return mapSet(set as unknown as PrismaFlashcardSetRecord);
  }

  async createSet(request: CreateFlashcardSetRequest, ownerId: string): Promise<FlashcardSet> {
    if (!request.title?.trim()) throw new Error("Title is required");
    const validCards = request.cards.filter((c) => c.faces.length >= 2);
    if (validCards.length < 2) throw new Error("At least 2 cards with at least 2 faces are required");

    const set = await prismaClient.flashcardSet.create({
      data: {
        title: request.title.trim(),
        description: request.description?.trim() ?? "",
        ownerId,
        cards: {
          create: validCards.map((card, index) => ({
            faces: normalizeFaces(card.faces) as any,
            order: index,
          })),
        },
      },
      include: { cards: { orderBy: { order: "asc" } } },
    });

    return mapSet(set as unknown as PrismaFlashcardSetRecord);
  }

  async updateSet(
    setId: string,
    ownerId: string,
    request: UpdateFlashcardSetRequest
  ): Promise<FlashcardSet> {
    const existing = await prismaClient.flashcardSet.findUnique({ where: { id: setId } });
    if (!existing) throw new Error(SERVICE_ERRORS.FLASHCARD_SET_NOT_FOUND);
    if (existing.ownerId !== ownerId) throw new Error(SERVICE_ERRORS.FORBIDDEN);

    const set = await prismaClient.$transaction(async (tx) => {
      if (request.cards !== undefined) {
        const validCards = request.cards.filter((c) => c.faces.length >= 2);
        await tx.flashcard.deleteMany({ where: { setId } });
        await tx.flashcard.createMany({
          data: validCards.map((card, index) => ({
            setId,
            faces: normalizeFaces(card.faces) as any,
            order: index,
          })),
        });
      }

      return tx.flashcardSet.update({
        where: { id: setId },
        data: {
          ...(request.title !== undefined && { title: request.title.trim() }),
          ...(request.description !== undefined && { description: request.description.trim() }),
        },
        include: { cards: { orderBy: { order: "asc" } } },
      });
    });

    return mapSet(set as unknown as PrismaFlashcardSetRecord);
  }

  async duplicateSet(setId: string, ownerId: string): Promise<FlashcardSet> {
    const original = await prismaClient.flashcardSet.findUnique({
      where: { id: setId },
      include: { cards: { orderBy: { order: "asc" } } },
    });
    if (!original) throw new Error(SERVICE_ERRORS.FLASHCARD_SET_NOT_FOUND);
    if (original.ownerId !== ownerId) throw new Error(SERVICE_ERRORS.FORBIDDEN);

    const copy = await prismaClient.flashcardSet.create({
      data: {
        title: `Копія — ${original.title}`,
        description: original.description,
        ownerId,
        cards: {
          create: original.cards.map((card, index) => ({
            faces: card.faces as any,
            order: index,
          })),
        },
      },
      include: { cards: { orderBy: { order: "asc" } } },
    });

    return mapSet(copy as unknown as PrismaFlashcardSetRecord);
  }

  async deleteSet(setId: string, ownerId: string): Promise<void> {
    const existing = await prismaClient.flashcardSet.findUnique({ where: { id: setId } });
    if (!existing) throw new Error(SERVICE_ERRORS.FLASHCARD_SET_NOT_FOUND);
    if (existing.ownerId !== ownerId) throw new Error(SERVICE_ERRORS.FORBIDDEN);

    await prismaClient.$transaction([
      prismaClient.flashcard.deleteMany({ where: { setId } }),
      prismaClient.flashcardSet.delete({ where: { id: setId } }),
    ]);
  }
}
