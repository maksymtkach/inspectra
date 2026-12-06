"use client";

import { useEffect, useState, useRef, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import {
  FlashcardDraftFooter,
  FlashcardDraftList,
  FlashcardSetMetaSection,
} from "@/components/flashcards-builder/sections";
import { type CardDraft } from "@/components/flashcards-builder/shared";
import { Breadcrumbs, SectionLabel } from "@/components/ui";
import type { FlashcardSet } from "@core/types";

export default function EditFlashcardSetPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [setData, setSetData] = useState<FlashcardSet | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cards, setCards] = useState<CardDraft[]>([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ApiClient.flashcardSets.getById(id).then((s: FlashcardSet) => {
      setSetData(s);
      setTitle(s.title);
      setDescription(s.description);
      setCards(s.cards.map((c) => ({
        draftId: c.id,
        faces: c.faces.map((f) => ({ faceId: crypto.randomUUID(), label: f.label, content: f.content })),
      })));
    })
    .catch((err) => setError(err instanceof Error ? err.message : "Помилка"))
    .finally(() => setIsLoading(false));
  }, [id]);

  function updateFace(draftId: string, faceId: string, field: "label" | "content", value: string) {
    setCards((prev) => prev.map((c) =>
      c.draftId === draftId
        ? { ...c, faces: c.faces.map((f) => (f.faceId === faceId ? { ...f, [field]: value } : f)) }
        : c
    ));
  }

  function addFace(draftId: string) {
    setCards((prev) => prev.map((c) =>
      c.draftId === draftId
        ? { ...c, faces: [...c.faces, { faceId: crypto.randomUUID(), label: "", content: "" }] }
        : c
    ));
  }

  function removeFace(draftId: string, faceId: string) {
    setCards((prev) => prev.map((c) =>
      c.draftId === draftId && c.faces.length > 2
        ? { ...c, faces: c.faces.filter((f) => f.faceId !== faceId) }
        : c
    ));
  }

  function removeCard(draftId: string) {
    setCards((prev) => prev.filter((c) => c.draftId !== draftId));
  }

  function duplicateCard(draftId: string) {
    setCards((prev) => {
      const idx = prev.findIndex((c) => c.draftId === draftId);
      if (idx === -1) return prev;
      const source = prev[idx];
      const copy: CardDraft = {
        draftId: crypto.randomUUID(),
        faces: source.faces.map((f) => ({ faceId: crypto.randomUUID(), label: f.label, content: f.content })),
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  }

  function addCard() {
    const template = cards[0]?.faces.map((f) => ({ faceId: crypto.randomUUID(), label: f.label, content: "" }))
      ?? [{ faceId: crypto.randomUUID(), label: "Питання", content: "" }, { faceId: crypto.randomUUID(), label: "Відповідь", content: "" }];
    setCards((prev) => [...prev, { draftId: crypto.randomUUID(), faces: template }]);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const validCards = cards.filter((c) => c.faces.every((f) => f.content.trim()));
    if (!title.trim()) { setError("Введіть назву набору"); return; }
    if (validCards.length < 2) { setError("Потрібно мінімум 2 повністю заповнені картки"); return; }
    setIsSubmitting(true);
    try {
      await ApiClient.flashcardSets.update(id, {
        title: title.trim(),
        description: description.trim(),
        cards: validCards.map((c) => ({
          faces: c.faces.map((f) => ({ label: f.label.trim() || "—", content: f.content.trim() })),
        })),
      });
      router.push(`/flashcards/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка збереження");
      setIsSubmitting(false);
    }
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;

  return (
    <div className="page-shell max-w-3xl">
      <Breadcrumbs className="mb-5" items={[
        { label: "Картки", href: "/flashcards" },
        { label: setData?.title ?? "Набір", href: `/flashcards/${id}` },
        { label: "Редагування" },
      ]} />

      <div className="page-heading">
        <SectionLabel as="div" className="mb-1">Редагування</SectionLabel>
        <h1 className="page-title">Редагувати набір</h1>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
        <FlashcardSetMetaSection
          description={description}
          onDescriptionChange={setDescription}
          onTitleChange={setTitle}
          title={title}
        />

        <FlashcardDraftList
          cards={cards}
          onAddFace={addFace}
          onDuplicateCard={duplicateCard}
          onRemoveCard={removeCard}
          onRemoveFace={removeFace}
          onUpdateFace={updateFace}
        />

        <div ref={bottomRef}>
          <FlashcardDraftFooter
            isSubmitting={isSubmitting}
            onAddCard={addCard}
            onCancel={() => router.back()}
            totalCards={cards.length}
          />
        </div>

        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      </form>
    </div>
  );
}
