"use client";

import { useState, useRef, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Copy, Plus, Trash2, X } from "lucide-react";
import { ApiClient } from "@/lib/api-client";
import { Button, Card, Input, SectionLabel, Breadcrumbs } from "@/components/ui";
import type { FlashcardFace } from "@core/types";

interface CardDraft {
  draftId: string;
  faces: { faceId: string; label: string; content: string }[];
}

const TEMPLATES: { name: string; faces: Omit<FlashcardFace, never>[] }[] = [
  { name: "Питання / Відповідь", faces: [{ label: "Питання", content: "" }, { label: "Відповідь", content: "" }] },
  { name: "Термін / Визначення", faces: [{ label: "Термін", content: "" }, { label: "Визначення", content: "" }] },
  { name: "Irregular Verb", faces: [{ label: "Infinitive", content: "" }, { label: "Past Simple", content: "" }, { label: "Past Participle", content: "" }] },
  { name: "Слово / Переклад / Приклад", faces: [{ label: "Word", content: "" }, { label: "Translation", content: "" }, { label: "Example", content: "" }] },
  { name: "Подія / Рік / Контекст", faces: [{ label: "Подія", content: "" }, { label: "Рік", content: "" }, { label: "Контекст", content: "" }] },
];

const FIELD_CLASS =
  "border-0 border-b border-neutral-200 bg-transparent px-0 py-1.5 text-sm text-neutral-950 " +
  "placeholder:text-neutral-400 focus:border-neutral-950 outline-none transition-colors w-full";

function newFaceId() { return crypto.randomUUID(); }

function newCardFromTemplate(template: typeof TEMPLATES[number]): CardDraft {
  return {
    draftId: crypto.randomUUID(),
    faces: template.faces.map((f) => ({ faceId: newFaceId(), label: f.label, content: "" })),
  };
}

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
          faces: c.faces.map((f) => ({ label: f.label.trim() || "—", content: f.content.trim() })),
        })),
      });
      router.push(`/flashcards/${set.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка створення набору");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page-shell max-w-3xl">
      <Breadcrumbs className="mb-5" items={[{ label: "Картки", href: "/flashcards" }, { label: "Новий набір" }]} />

      <div className="page-heading">
        <SectionLabel as="div" className="mb-1">Новий набір</SectionLabel>
        <h1 className="page-title">Створити картки</h1>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
        {/* Meta */}
        <Card>
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">Назва набору *</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Наприклад: Irregular Verbs" className="text-base" />
            </div>
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">Опис (необов'язково)</label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Коротко опишіть набір" />
            </div>
          </div>
        </Card>

        {/* Template chooser */}
        <div>
          <p className="text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">Шаблон карток</p>
          <div className="flex flex-wrap gap-2">
            {TEMPLATES.map((t, i) => (
              <button
                key={i}
                type="button"
                onClick={() => applyTemplate(i)}
                className={`text-xs px-3 py-1.5 border transition-colors ${
                  activeTemplate === i
                    ? "border-neutral-950 bg-neutral-950 text-white"
                    : "border-neutral-200 text-neutral-500 hover:border-neutral-950 hover:text-neutral-950"
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
          <p className="text-xs text-neutral-400 mt-2">
            Шаблон задає назви граней. Можна змінити вручну або додати/видалити грані на кожній картці.
          </p>
        </div>

        {/* Cards */}
        <div className="flex flex-col gap-3">
          {cards.map((card, cardIndex) => (
            <Card key={card.draftId} padding="none">
              {/* Card header */}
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

              {/* Faces grid */}
              <div className="flex divide-x divide-neutral-100">
                {card.faces.map((face, faceIndex) => (
                  <div key={face.faceId} className="flex-1 min-w-0 px-4 py-4 relative group/face">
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

                {/* Add face button */}
                <div className="flex items-center px-3">
                  <button
                    type="button"
                    onClick={() => addFace(card.draftId)}
                    className="flex flex-col items-center gap-1 text-neutral-300 hover:text-neutral-950 transition-colors py-4"
                    title="Додати грань"
                  >
                    <Plus size={14} />
                    <span className="text-[9px] uppercase tracking-widest writing-mode-vertical" style={{ writingMode: "vertical-rl" }}>грань</span>
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Add card */}
        <div ref={bottomRef}>
          <button
            type="button"
            onClick={addCard}
            className="w-full flex items-center justify-center gap-2 border border-dashed border-neutral-300 py-4 text-sm text-neutral-400 hover:border-neutral-950 hover:text-neutral-950 transition-colors"
          >
            <Plus size={15} />
            Додати картку
          </button>
        </div>

        {error && <div className="p-3 border border-red-200 bg-red-50 text-red-700 text-sm">{error}</div>}

        <div className="flex items-center justify-end gap-3 border-t border-neutral-100 pt-5">
          <Button type="button" variant="outline" onClick={() => router.back()}>Скасувати</Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? "Збереження..." : "Створити набір"}
          </Button>
        </div>
      </form>
    </div>
  );
}
