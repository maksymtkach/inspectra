"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { ApiClient } from "@/lib/api-client";
import { Button, Breadcrumbs } from "@/components/ui";
import type { Flashcard, FlashcardSet } from "@core/types";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const MAX_PAIRS = 6;

interface Tile {
  id: string;       // unique tile id
  cardId: string;   // matches to its pair
  text: string;
  type: "face0" | "face1";
  matched: boolean;
}

export default function MatchStudyPage() {
  const { id } = useParams<{ id: string }>();
  const [set, setSet] = useState<FlashcardSet | null>(null);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [selected, setSelected] = useState<Tile | null>(null);
  const [wrongPair, setWrongPair] = useState<[string, string] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [startTime, setStartTime] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  function buildTiles(cards: Flashcard[]): Tile[] {
    const subset = shuffle(cards).slice(0, MAX_PAIRS);
    const fronts: Tile[] = subset.map((c) => ({
      id: `face0-${c.id}`,
      cardId: c.id,
      text: c.faces[0]?.content ?? "",
      type: "face0",
      matched: false,
    }));
    const backs: Tile[] = subset.map((c) => ({
      id: `face1-${c.id}`,
      cardId: c.id,
      text: c.faces[1]?.content ?? "",
      type: "face1",
      matched: false,
    }));
    return shuffle([...fronts, ...backs]);
  }

  useEffect(() => {
    ApiClient.flashcardSets
      .getById(id)
      .then((s) => {
        setSet(s);
        setTiles(buildTiles(s.cards));
        setStartTime(Date.now());
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Помилка"))
      .finally(() => setIsLoading(false));
  }, [id]);

  // Timer
  useEffect(() => {
    if (done || isLoading) return;
    const interval = setInterval(() => setElapsed(Math.floor((Date.now() - startTime) / 1000)), 500);
    return () => clearInterval(interval);
  }, [done, isLoading, startTime]);

  function handleSelect(tile: Tile) {
    if (tile.matched || wrongPair) return;
    if (selected?.id === tile.id) { setSelected(null); return; }

    if (!selected) {
      setSelected(tile);
      return;
    }

    // Check if match
    if (selected.cardId === tile.cardId && selected.type !== tile.type) {
      const newTiles = tiles.map((t) =>
        t.cardId === tile.cardId ? { ...t, matched: true } : t
      );
      setTiles(newTiles);
      setSelected(null);
      if (newTiles.every((t) => t.matched)) {
        setElapsed(Math.floor((Date.now() - startTime) / 1000));
        setDone(true);
      }
    } else {
      setWrongPair([selected.id, tile.id]);
      setTimeout(() => {
        setWrongPair(null);
        setSelected(null);
      }, 700);
    }
  }

  function restart() {
    if (!set) return;
    setTiles(buildTiles(set.cards));
    setSelected(null);
    setWrongPair(null);
    setDone(false);
    setStartTime(Date.now());
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;
  if (error) return <div className="p-8 text-red-600 text-sm">{error}</div>;
  if (!set) return null;

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  if (done) {
    return (
      <div className="page-shell">
        <div className="max-w-2xl mx-auto flex flex-col items-center gap-6 py-16 text-center">
          <p className="text-2xl font-medium tracking-[-0.02em]">Всі пари знайдено!</p>
          <p className="text-neutral-500 text-sm">Час: {formatTime(elapsed)}</p>
          <div className="flex gap-3">
            <Button variant="outline" onClick={restart}>
              <RotateCcw size={14} className="mr-1.5" />
              Нова гра
            </Button>
            <Link href={`/flashcards/${id}`}>
              <Button variant="primary">До набору</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <Breadcrumbs
        className="mb-5"
        items={[
          { label: "Картки", href: "/flashcards" },
          { label: set.title, href: `/flashcards/${id}` },
          { label: "Відповідність" },
        ]}
      />
      <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm font-medium text-neutral-950">{set.title}</p>
        <span className="text-sm text-neutral-400 font-mono">{formatTime(elapsed)}</span>
      </div>

      <p className="text-sm text-neutral-500 mb-6">Натисніть на картку, щоб вибрати, потім натисніть на відповідну пару.</p>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {tiles.map((tile) => {
          const isSelected = selected?.id === tile.id;
          const isWrong = wrongPair?.includes(tile.id);

          let className = "rounded-xl p-4 text-sm text-left border min-h-[80px] flex items-center transition-all duration-150 cursor-pointer ";
          if (tile.matched) {
            className += "border-green-200 bg-green-50 text-green-700 cursor-default opacity-50";
          } else if (isWrong) {
            className += "border-red-400 bg-red-50 text-red-800";
          } else if (isSelected) {
            className += "border-teal-600 bg-teal-600 text-white shadow-md";
          } else {
            className += "border-slate-200 hover:border-teal-400 hover:shadow-sm";
          }

          return (
            <button
              key={tile.id}
              className={className}
              onClick={() => handleSelect(tile)}
              disabled={tile.matched}
            >
              {tile.text}
            </button>
          );
        })}
      </div>
      </div>
    </div>
  );
}
