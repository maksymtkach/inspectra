"use client";

import type { FlashcardFace } from "@core/types";

export interface CardDraft {
  draftId: string;
  faces: { faceId: string; label: string; content: string }[];
}

export const TEMPLATES: {
  name: string;
  faces: Omit<FlashcardFace, never>[];
}[] = [
  {
    name: "Питання / Відповідь",
    faces: [
      { label: "Питання", content: "" },
      { label: "Відповідь", content: "" },
    ],
  },
  {
    name: "Термін / Визначення",
    faces: [
      { label: "Термін", content: "" },
      { label: "Визначення", content: "" },
    ],
  },
  {
    name: "Irregular Verb",
    faces: [
      { label: "Infinitive", content: "" },
      { label: "Past Simple", content: "" },
      { label: "Past Participle", content: "" },
    ],
  },
  {
    name: "Слово / Переклад / Приклад",
    faces: [
      { label: "Word", content: "" },
      { label: "Translation", content: "" },
      { label: "Example", content: "" },
    ],
  },
  {
    name: "Подія / Рік / Контекст",
    faces: [
      { label: "Подія", content: "" },
      { label: "Рік", content: "" },
      { label: "Контекст", content: "" },
    ],
  },
];

export const FIELD_CLASS =
  "w-full border-0 border-b border-neutral-200 bg-transparent px-0 py-1.5 text-sm " +
  "text-neutral-950 placeholder:text-neutral-400 outline-none transition-colors focus:border-teal-500";

export function newFaceId() {
  return crypto.randomUUID();
}

export function newCardFromTemplate(
  template: (typeof TEMPLATES)[number]
): CardDraft {
  return {
    draftId: crypto.randomUUID(),
    faces: template.faces.map((face) => ({
      faceId: newFaceId(),
      label: face.label,
      content: "",
    })),
  };
}
