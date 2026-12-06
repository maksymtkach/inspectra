"use client";

import { RotateCcw } from "lucide-react";
import { CompletionActions } from "@/components/flashcards-assessment/sections";
import { Button } from "@/components/ui";

export function MatchCompletion({
  elapsedLabel,
  onRestart,
  setId,
}: {
  elapsedLabel: string;
  onRestart: () => void;
  setId: string;
}) {
  return (
    <div className="flex flex-col items-center gap-6 py-16 text-center">
      <p className="text-2xl font-medium tracking-[-0.02em]">
        Всі пари знайдено!
      </p>
      <p className="text-sm text-neutral-500">Час: {elapsedLabel}</p>
      <CompletionActions
        onRestart={onRestart}
        restartLabel="Нова гра"
        setId={setId}
      />
    </div>
  );
}

export function MatchBoard<T extends { id: string; matched: boolean; text: string }>({
  isSelected,
  isWrong,
  onSelect,
  tiles,
}: {
  isSelected: (id: string) => boolean;
  isWrong: (id: string) => boolean;
  onSelect: (tile: T) => void;
  tiles: T[];
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {tiles.map((tile) => {
        let className =
          "flex min-h-[80px] items-center rounded-xl border p-4 text-left text-sm transition-all duration-150 ";

        if (tile.matched) {
          className +=
            "cursor-default border-green-200 bg-green-50 text-green-700 opacity-50";
        } else if (isWrong(tile.id)) {
          className += "border-red-400 bg-red-50 text-red-800";
        } else if (isSelected(tile.id)) {
          className += "border-teal-600 bg-teal-600 text-white shadow-md";
        } else {
          className += "border-slate-200 hover:border-teal-400 hover:shadow-sm";
        }

        return (
          <button
            key={tile.id}
            className={className}
            onClick={() => onSelect(tile)}
            disabled={tile.matched}
          >
            {tile.text}
          </button>
        );
      })}
    </div>
  );
}
