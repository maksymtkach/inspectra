"use client";

export function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
}

export const FACE_STYLES = [
  {
    box: "border-slate-200 bg-white",
    text: "text-neutral-950",
    label: "text-neutral-400",
  },
  {
    box: "border-teal-200 bg-teal-50",
    text: "text-teal-900",
    label: "text-teal-400",
  },
  {
    box: "border-slate-200 bg-slate-50",
    text: "text-neutral-800",
    label: "text-neutral-400",
  },
  {
    box: "border-teal-100 bg-teal-100",
    text: "text-teal-800",
    label: "text-teal-400",
  },
];
