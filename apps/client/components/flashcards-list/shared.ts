"use client";

import type { FlashcardFace, FlashcardSet } from "@core/types";

export type Tab = "all" | "mine";

export function pluralCards(count: number) {
  if (count === 1) return "1 картка";
  if (count >= 2 && count <= 4) return `${count} картки`;
  return `${count} карток`;
}

export function exportSet(set: FlashcardSet) {
  const lines = set.cards.map((card) =>
    card.faces.map((face: FlashcardFace) => face.content).join("\t")
  );
  const blob = new Blob([lines.join("\n")], {
    type: "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${set.title.replace(/[^\w\s-]/g, "")}.txt`;
  anchor.click();
  URL.revokeObjectURL(url);
}
