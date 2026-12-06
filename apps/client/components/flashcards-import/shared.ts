"use client";

export type Preset = "quizlet" | "csv" | "custom";

export const PRESETS: {
  key: Preset;
  label: string;
  cardSep: string;
  faceSep: string;
}[] = [
  {
    key: "quizlet",
    label: "Quizlet (Tab / Новий рядок)",
    cardSep: "\n",
    faceSep: "\t",
  },
  {
    key: "csv",
    label: "CSV (Кома / Новий рядок)",
    cardSep: "\n",
    faceSep: ",",
  },
  {
    key: "custom",
    label: "Власний формат",
    cardSep: "\n",
    faceSep: "\t",
  },
];

export const SEP_OPTIONS = [
  { label: "Tab", value: "\t" },
  { label: "Новий рядок", value: "\n" },
  { label: "Кома", value: "," },
  { label: "Крапка з комою", value: ";" },
  { label: "Пробіл", value: " " },
];

export function parseCards(text: string, cardSep: string, faceSep: string) {
  const rawCards = text.split(cardSep === "\n" ? /\r?\n/ : cardSep);
  const result: string[][] = [];

  for (const line of rawCards) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const faces =
      faceSep === "\t" ? trimmed.split(/\t/) : trimmed.split(faceSep);

    if (faces.length >= 2 && faces.every((face) => face.trim())) {
      result.push(faces.map((face) => face.trim()));
    }
  }

  return result;
}

export function getRecognizedCardsLabel(count: number) {
  if (count === 1) return "картка";
  if (count <= 4) return "картки";
  return "карток";
}

export function getPasteHint(preset: Preset) {
  if (preset === "quizlet") {
    return "Скопіюйте текст із Quizlet → Export → Copy text";
  }
  if (preset === "csv") {
    return "Кожен рядок — картка. Перше значення — питання, друге — відповідь.";
  }
  return "Кожен рядок — картка. Значення розділені обраними роздільниками.";
}

export function getPlaceholder(preset: Preset) {
  if (preset === "csv") {
    return "apple,яблуко\nbanana,банан\ncherry,вишня";
  }
  return "apple\tяблуко\nbanana\tбанан\ncherry\tвишня";
}
