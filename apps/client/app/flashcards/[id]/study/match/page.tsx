"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { AssessmentHeader } from "@/components/flashcards-assessment/sections";
import { shuffle } from "@/components/flashcards-assessment/shared";
import {
  MatchBoard,
  MatchCompletion,
} from "@/components/flashcards-match/sections";
import { Breadcrumbs } from "@/components/ui";
import type { Flashcard, FlashcardSet } from "@core/types";

const MAX_PAIRS = 6;

interface Tile {
  id: string;
  cardId: string;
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
        <div className="max-w-2xl mx-auto">
          <MatchCompletion
            elapsedLabel={formatTime(elapsed)}
            onRestart={restart}
            setId={id}
          />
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
      <AssessmentHeader
        progressLabel={formatTime(elapsed)}
        subtitle=""
        title={set.title}
      />

      <p className="text-sm text-neutral-500 mb-6">Натисніть на картку, щоб вибрати, потім натисніть на відповідну пару.</p>

      <MatchBoard
        isSelected={(tileId) => selected?.id === tileId}
        isWrong={(tileId) => wrongPair?.includes(tileId) ?? false}
        onSelect={handleSelect}
        tiles={tiles}
      />
      </div>
    </div>
  );
}
