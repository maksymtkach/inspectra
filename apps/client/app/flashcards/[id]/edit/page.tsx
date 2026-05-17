"use client";

import { useEffect, useState, useRef, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { Copy, Plus, Trash2, X } from "lucide-react";
import { ApiClient } from "@/lib/api-client";
import { Button, Card, Input, SectionLabel, Breadcrumbs } from "@/components/ui";
import type { FlashcardSet } from "@core/types";

interface FaceDraft { faceId: string; label: string; content: string }
interface CardDraft { draftId: string; faces: FaceDraft[] }

const FIELD_CLASS =
  "border-0 border-b border-neutral-200 bg-transparent px-0 py-1.5 text-sm text-neutral-950 " +
  "placeholder:text-neutral-400 focus:border-teal-500 outline-none transition-colors w-full";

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
        <Card>
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">Назва набору *</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Назва набору" className="text-base" />
            </div>
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">Опис (необов'язково)</label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Коротко опишіть набір" />
            </div>
          </div>
        </Card>

        <div className="flex flex-col gap-3">
          {cards.map((card, cardIndex) => (
            <Card key={card.draftId} padding="none">
              <div className="flex items-center justify-between px-5 py-2.5 border-b border-neutral-100">
                <span className="font-mono text-xs font-medium text-neutral-400">{cardIndex + 1}</span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => duplicateCard(card.draftId)} className="p-1 text-neutral-300 hover:text-neutral-600 transition-colors" title="Дублювати картку">
                    <Copy size={13} />
                  </button>
                  {cards.length > 2 && (
                    <button type="button" onClick={() => removeCard(card.draftId)} className="p-1 text-neutral-300 hover:text-red-500 transition-colors">
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex divide-x divide-neutral-100">
                {card.faces.map((face, faceIndex) => (
                  <div key={face.faceId} className="flex-1 min-w-0 px-4 py-4 group/face">
                    <div className="flex items-center gap-2 mb-2">
                      <input
                        type="text"
                        value={face.label}
                        onChange={(e) => updateFace(card.draftId, face.faceId, "label", e.target.value)}
                        placeholder={`Грань ${faceIndex + 1}`}
                        className="text-[10px] font-medium uppercase tracking-widest text-neutral-400 bg-transparent outline-none w-full placeholder:text-neutral-300"
                      />
                      {card.faces.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removeFace(card.draftId, face.faceId)}
                          className="shrink-0 text-neutral-200 hover:text-red-400 transition-colors opacity-0 group-hover/face:opacity-100"
                        >
                          <X size={11} />
                        </button>
                      )}
                    </div>
                    <textarea
                      className={FIELD_CLASS + " min-h-[60px] resize-none"}
                      placeholder="Вміст..."
                      value={face.content}
                      onChange={(e) => updateFace(card.draftId, face.faceId, "content", e.target.value)}
                      rows={3}
                    />
                  </div>
                ))}
                <div className="flex items-center px-3">
                  <button
                    type="button"
                    onClick={() => addFace(card.draftId)}
                    className="flex flex-col items-center gap-1 text-neutral-300 hover:text-neutral-950 transition-colors py-4"
                    title="Додати грань"
                  >
                    <Plus size={14} />
                    <span className="text-[9px] uppercase tracking-widest" style={{ writingMode: "vertical-rl" }}>грань</span>
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div ref={bottomRef}>
          <button
            type="button"
            onClick={addCard}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-4 text-sm text-slate-400 transition-all hover:border-slate-500 hover:text-slate-700"
          >
            <Plus size={15} />
            Додати картку
          </button>
        </div>

        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <div className="flex items-center justify-end gap-3 border-t border-neutral-100 pt-5">
          <Button type="button" variant="outline" onClick={() => router.back()}>Скасувати</Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? "Збереження..." : "Зберегти зміни"}
          </Button>
        </div>
      </form>
    </div>
  );
}
