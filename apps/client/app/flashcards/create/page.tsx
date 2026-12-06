"use client";

import { useState, useRef, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import {
  FlashcardDraftFooter,
  FlashcardDraftList,
  FlashcardSetMetaSection,
  TemplateChooserSection,
} from "@/components/flashcards-builder/sections";
import {
  newCardFromTemplate,
  newFaceId,
  TEMPLATES,
  type CardDraft,
} from "@/components/flashcards-builder/shared";
import { Breadcrumbs, SectionLabel } from "@/components/ui";

export default function CreateFlashcardSetPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [activeTemplate, setActiveTemplate] = useState(0);
  const [cards, setCards] = useState<CardDraft[]>([
    newCardFromTemplate(TEMPLATES[0]),
    newCardFromTemplate(TEMPLATES[0]),
  ]);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  function applyTemplate(templateIndex: number) {
    setActiveTemplate(templateIndex);
    setCards((prev) =>
      prev.map((c) => ({
        ...c,
        faces: TEMPLATES[templateIndex].faces.map((f) => ({
          faceId: newFaceId(),
          label: f.label,
          content: "",
        })),
      }))
    );
  }

  function updateFace(draftId: string, faceId: string, field: "label" | "content", value: string) {
    setCards((prev) =>
      prev.map((c) =>
        c.draftId === draftId
          ? { ...c, faces: c.faces.map((f) => (f.faceId === faceId ? { ...f, [field]: value } : f)) }
          : c
      )
    );
  }

  function addFace(draftId: string) {
    setCards((prev) =>
      prev.map((c) =>
        c.draftId === draftId
          ? { ...c, faces: [...c.faces, { faceId: newFaceId(), label: "", content: "" }] }
          : c
      )
    );
  }

  function removeFace(draftId: string, faceId: string) {
    setCards((prev) =>
      prev.map((c) =>
        c.draftId === draftId && c.faces.length > 2
          ? { ...c, faces: c.faces.filter((f) => f.faceId !== faceId) }
          : c
      )
    );
  }

  function removeCard(draftId: string) {
    setCards((prev) => prev.filter((c) => c.draftId !== draftId));
  }

  function addCard() {
    setCards((prev) => [...prev, newCardFromTemplate(TEMPLATES[activeTemplate])]);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  function duplicateCard(draftId: string) {
    setCards((prev) => {
      const idx = prev.findIndex((c) => c.draftId === draftId);
      if (idx === -1) return prev;
      const source = prev[idx];
      const copy: CardDraft = {
        draftId: crypto.randomUUID(),
        faces: source.faces.map((f) => ({ faceId: newFaceId(), label: f.label, content: f.content })),
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const validCards = cards.filter((c) => c.faces.every((f) => f.content.trim()));
    if (!title.trim()) { setError("Введіть назву набору"); return; }
    if (validCards.length < 2) { setError("Додайте принаймні 2 заповнені картки"); return; }

    setIsSubmitting(true);
    try {
      const set = await ApiClient.flashcardSets.create({
        title: title.trim(),
        description: description.trim(),
        cards: validCards.map((c) => ({
          faces: c.faces.map((f) => ({ label: f.label.trim() || "-", content: f.content.trim() })),
        })),
      });
      router.push(`/flashcards/${set.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка створення набору");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page-shell">
      <Breadcrumbs className="mb-5" items={[{ label: "Картки", href: "/flashcards" }, { label: "Новий набір" }]} />

      <div className="page-heading">
        <SectionLabel as="div" className="mb-1">Новий набір</SectionLabel>
        <h1 className="page-title">Створити картки</h1>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
        <FlashcardSetMetaSection
          description={description}
          onDescriptionChange={setDescription}
          onTitleChange={setTitle}
          title={title}
        />

        <TemplateChooserSection
          activeTemplate={activeTemplate}
          onSelect={applyTemplate}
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
