"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import {
  FaceLabelsSection,
  ImportFormatSection,
  PasteInputSection,
  PreviewSection,
} from "@/components/flashcards-import/sections";
import {
  parseCards,
  PRESETS,
  type Preset,
} from "@/components/flashcards-import/shared";
import { Button, Input, SectionLabel, Breadcrumbs } from "@/components/ui";
import type { FlashcardFace } from "@core/types";

export default function ImportFlashcardsPage() {
  const router = useRouter();

  const [preset, setPreset] = useState<Preset>("quizlet");
  const [cardSep, setCardSep] = useState("\n");
  const [faceSep, setFaceSep] = useState("\t");
  const [text, setText] = useState("");
  const [title, setTitle]       = useState("");
  const [faceLabels, setFaceLabels] = useState<string[]>(["Питання", "Відповідь"]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  function applyPreset(key: Preset) {
    const p = PRESETS.find((presetOption) => presetOption.key === key)!;
    setPreset(key);
    setCardSep(p.cardSep);
    setFaceSep(p.faceSep);
  }

  const parsed = useMemo(() => parseCards(text, cardSep, faceSep), [text, cardSep, faceSep]);
  const faceCount = useMemo(() => Math.max(2, ...parsed.map((r) => r.length)), [parsed]);

  useEffect(() => {
    setFaceLabels((current) => {
      if (current.length === faceCount) return current;

      const next = [...current];
      while (next.length < faceCount) {
        next.push(`Грань ${next.length + 1}`);
      }
      return next.slice(0, faceCount);
    });
  }, [faceCount]);

  function updateLabel(i: number, val: string) {
    setFaceLabels((prev) => prev.map((l, idx) => (idx === i ? val : l)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!title.trim()) { setError("Введіть назву набору"); return; }
    if (parsed.length < 2) { setError("Додайте принаймні 2 картки"); return; }

    setIsSubmitting(true);
    try {
      const cards = parsed.map((faces) => ({
        faces: faces.map((content, i): FlashcardFace => ({
          label: (faceLabels[i] ?? `Грань ${i + 1}`).trim() || `Грань ${i + 1}`,
          content,
        })),
      }));

      const set = await ApiClient.flashcardSets.create({
        title: title.trim(),
        description: "",
        cards,
      });
      router.push(`/flashcards/${set.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка імпорту");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page-shell max-w-3xl">
      <Breadcrumbs
        className="mb-5"
        items={[{ label: "Картки", href: "/flashcards" }, { label: "Імпорт" }]}
      />

      <div className="page-heading">
        <SectionLabel as="div" className="mb-1">Імпорт</SectionLabel>
        <h1 className="page-title">Імпортувати картки</h1>
        <p className="page-intro">
          Вставте текст із Quizlet, Anki, Google Sheets або будь-якого іншого джерела.
          Підтримуються Tab-роздільники (стандарт Quizlet) і CSV.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
        <ImportFormatSection
          cardSep={cardSep}
          faceSep={faceSep}
          onApplyPreset={applyPreset}
          onCardSepChange={setCardSep}
          onFaceSepChange={setFaceSep}
          preset={preset}
        />

        <PasteInputSection
          onTextChange={setText}
          parsedCount={parsed.length}
          preset={preset}
          text={text}
        />

        {parsed.length > 0 && (
          <FaceLabelsSection
            faceCount={faceCount}
            faceLabels={faceLabels}
            onLabelChange={updateLabel}
          />
        )}

        {parsed.length > 0 && (
          <PreviewSection
            faceCount={faceCount}
            faceLabels={faceLabels}
            parsed={parsed}
          />
        )}

        <div>
          <label className="block text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">
            Назва набору *
          </label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Наприклад: Irregular Verbs"
            className="text-base"
          />
        </div>

        {error && (
          <div className="p-3 border border-red-200 bg-red-50 text-red-700 text-sm">{error}</div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-neutral-100 pt-5">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Скасувати
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting || parsed.length < 2}>
            {isSubmitting ? "Імпорт..." : `Створити набір (${parsed.length} карток)`}
          </Button>
        </div>
      </form>
    </div>
  );
}
