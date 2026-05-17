"use client";

import { useState, useMemo, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { Button, Input, SectionLabel, Breadcrumbs } from "@/components/ui";
import type { FlashcardFace } from "@core/types";

// ── Parse logic ────────────────────────────────────────────────────────────

type Preset = "quizlet" | "csv" | "custom";

const PRESETS: { key: Preset; label: string; cardSep: string; faceSep: string }[] = [
  { key: "quizlet", label: "Quizlet (Tab / Новий рядок)", cardSep: "\n",  faceSep: "\t"  },
  { key: "csv",     label: "CSV (Кома / Новий рядок)",    cardSep: "\n",  faceSep: ","   },
  { key: "custom",  label: "Власний формат",               cardSep: "\n",  faceSep: "\t"  },
];

const SEP_OPTIONS = [
  { label: "Tab",          value: "\t"  },
  { label: "Новий рядок",  value: "\n"  },
  { label: "Кома",         value: ","   },
  { label: "Крапка з комою", value: ";" },
  { label: "Пробіл",       value: " "  },
];

function parseCards(text: string, cardSep: string, faceSep: string): string[][] {
  const rawCards = text.split(cardSep === "\n" ? /\r?\n/ : cardSep);
  const result: string[][] = [];
  for (const line of rawCards) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const faces = faceSep === "\t"
      ? trimmed.split(/\t/)
      : trimmed.split(faceSep);
    if (faces.length >= 2 && faces.every((f) => f.trim())) {
      result.push(faces.map((f) => f.trim()));
    }
  }
  return result;
}

// ── Component ───────────────────────────────────────────────────────────────

export default function ImportFlashcardsPage() {
  const router = useRouter();

  const [preset, setPreset]     = useState<Preset>("quizlet");
  const [cardSep, setCardSep]   = useState("\n");
  const [faceSep, setFaceSep]   = useState("\t");
  const [text, setText]         = useState("");
  const [title, setTitle]       = useState("");
  const [faceLabels, setFaceLabels] = useState<string[]>(["Питання", "Відповідь"]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError]       = useState("");

  function applyPreset(key: Preset) {
    const p = PRESETS.find((x) => x.key === key)!;
    setPreset(key);
    setCardSep(p.cardSep);
    setFaceSep(p.faceSep);
  }

  // Live-parse preview
  const parsed = useMemo(() => parseCards(text, cardSep, faceSep), [text, cardSep, faceSep]);

  // Sync faceLabels length to max faces found
  const faceCount = useMemo(() => Math.max(2, ...parsed.map((r) => r.length)), [parsed]);
  if (faceLabels.length !== faceCount) {
    const next = [...faceLabels];
    while (next.length < faceCount) next.push(`Грань ${next.length + 1}`);
    setFaceLabels(next.slice(0, faceCount));
  }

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

        {/* ── Format ── */}
        <div>
          <p className="text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">Формат</p>
          <div className="flex flex-wrap gap-2 mb-4">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => applyPreset(p.key)}
                className={`rounded-xl border px-3 py-1.5 text-xs transition-all ${
                  preset === p.key
                    ? "border-teal-600 bg-teal-600 text-white"
                    : "border-slate-200 text-slate-500 hover:border-slate-400 hover:text-slate-900"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {preset === "custom" && (
            <div className="flex gap-4 flex-wrap">
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-1">
                  Між гранями (term/definition)
                </label>
                <select
                  value={faceSep}
                  onChange={(e) => setFaceSep(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none transition-all focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20"
                >
                  {SEP_OPTIONS.filter((o) => o.value !== cardSep).map((o) => (
                    <option key={o.label} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-1">
                  Між картками
                </label>
                <select
                  value={cardSep}
                  onChange={(e) => setCardSep(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none transition-all focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20"
                >
                  {SEP_OPTIONS.filter((o) => o.value !== faceSep).map((o) => (
                    <option key={o.label} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* ── Paste area ── */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-medium uppercase tracking-widest text-neutral-400">Текст</p>
            {parsed.length > 0 && (
              <span className="text-xs text-neutral-500 font-medium">
                {parsed.length} {parsed.length === 1 ? "картка" : parsed.length <= 4 ? "картки" : "карток"} розпізнано
              </span>
            )}
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              preset === "csv"
                ? "apple,яблуко\nbanana,банан\ncherry,вишня"
                : "apple\tяблуко\nbanana\tбанан\ncherry\tвишня"
            }
            rows={8}
            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-mono outline-none transition-all focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20 resize-y placeholder:text-slate-300"
          />
          <p className="text-xs text-neutral-400 mt-1">
            {preset === "quizlet"
              ? "Скопіюйте текст із Quizlet → Export → Copy text"
              : preset === "csv"
              ? "Кожен рядок — картка. Перше значення — питання, друге — відповідь."
              : "Кожен рядок — картка. Значення розділені обраними роздільниками."}
          </p>
        </div>

        {/* ── Face labels ── */}
        {parsed.length > 0 && (
          <div>
            <p className="text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">
              Назви граней
            </p>
            <div className="flex flex-wrap gap-3">
              {Array.from({ length: faceCount }).map((_, i) => (
                <div key={i} className="flex flex-col gap-1 min-w-[140px]">
                  <label className="text-[10px] uppercase tracking-widest text-neutral-400">
                    Грань {i + 1}
                  </label>
                  <Input
                    value={faceLabels[i] ?? ""}
                    onChange={(e) => updateLabel(i, e.target.value)}
                    placeholder={`Грань ${i + 1}`}
                    className="text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Preview ── */}
        {parsed.length > 0 && (
          <div>
            <p className="text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">
              Попередній перегляд
            </p>
            <div className="overflow-hidden rounded-2xl border border-slate-100">
              {/* Header */}
              <div className="flex border-b border-neutral-100 bg-neutral-50">
                <div className="w-8 shrink-0 border-r border-neutral-100" />
                {Array.from({ length: faceCount }).map((_, i) => (
                  <div
                    key={i}
                    className={`flex-1 px-3 py-2 text-[9px] font-medium uppercase tracking-widest text-neutral-400 ${i > 0 ? "border-l border-neutral-100" : ""}`}
                  >
                    {faceLabels[i] || `Грань ${i + 1}`}
                  </div>
                ))}
              </div>

              {/* Rows — show first 8 */}
              {parsed.slice(0, 8).map((faces, ri) => (
                <div key={ri} className="flex border-b border-neutral-50 hover:bg-neutral-50 transition-colors">
                  <div className="w-8 shrink-0 flex items-center justify-center border-r border-neutral-100 font-mono text-[10px] text-neutral-300">
                    {ri + 1}
                  </div>
                  {Array.from({ length: faceCount }).map((_, fi) => (
                    <div
                      key={fi}
                      className={`flex-1 px-3 py-2.5 text-sm text-neutral-700 ${fi > 0 ? "border-l border-neutral-100" : ""}`}
                    >
                      {faces[fi] ?? <span className="text-neutral-300 italic">—</span>}
                    </div>
                  ))}
                </div>
              ))}

              {parsed.length > 8 && (
                <div className="px-4 py-2 text-xs text-neutral-400 bg-neutral-50">
                  + ще {parsed.length - 8} карток
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Set title ── */}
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
