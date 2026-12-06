"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, RotateCcw, Shuffle } from "lucide-react";
import { Button } from "@/components/ui";
import { FACE_STYLES } from "@/components/flashcards-study/shared";
import type { Flashcard } from "@core/types";

export function StudyToolbar({
  isShuffled,
  onToggleShuffle,
  title,
}: {
  isShuffled: boolean;
  onToggleShuffle: () => void;
  title: string;
}) {
  return (
    <div className="mb-5 flex items-center justify-between">
      <p className="text-sm font-medium text-neutral-950">{title}</p>
      <button
        onClick={onToggleShuffle}
        className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs transition-all ${
          isShuffled
            ? "border-teal-600 bg-teal-600 text-white"
            : "border-slate-200 text-slate-500 hover:border-slate-400 hover:text-slate-900"
        }`}
      >
        <Shuffle size={11} />
        Перемішати
      </button>
    </div>
  );
}

export function StudyProgress({
  cardIndex,
  progress,
  totalCards,
  totalFaces,
}: {
  cardIndex: number;
  progress: number;
  totalCards: number;
  totalFaces: number;
}) {
  return (
    <div className="mb-8">
      <div className="mb-1.5 flex justify-between text-xs text-neutral-400">
        <span className="font-mono">
          {cardIndex + 1} / {totalCards}
        </span>
        <span>
          {totalFaces > 1 ? "клік ліво/право — грань · " : ""}
          ← → — картка
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-teal-500 transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export function StudyCompletion({
  cardCount,
  onRestart,
  setId,
}: {
  cardCount: number;
  onRestart: () => void;
  setId: string;
}) {
  return (
    <div className="flex flex-col items-center gap-6 rounded-2xl border border-slate-200 py-16 text-center">
      <p className="text-2xl font-medium tracking-[-0.02em]">Набір завершено</p>
      <p className="text-sm text-neutral-500">Усі {cardCount} карток пройдено</p>
      <div className="flex gap-3">
        <Button variant="outline" onClick={onRestart}>
          <RotateCcw size={13} className="mr-1.5" />
          Спочатку
        </Button>
        <Link href={`/flashcards/${setId}`}>
          <Button variant="primary">До набору</Button>
        </Link>
      </div>
    </div>
  );
}

export function FaceTabs({
  activeFaceIndex,
  card,
  onSelectFace,
}: {
  activeFaceIndex: number;
  card: Flashcard;
  onSelectFace: (index: number) => void;
}) {
  if (card.faces.length < 2) return null;

  return (
    <div className="mb-3 flex justify-center gap-1.5">
      {card.faces.map((face, index) => (
        <button
          key={`${face.label}-${index}`}
          onClick={() => onSelectFace(index)}
          className={`rounded-lg px-3 py-1 text-xs font-medium uppercase tracking-widest transition-all ${
            index === activeFaceIndex
              ? "bg-teal-500 text-white"
              : "text-neutral-400 hover:text-teal-600"
          }`}
        >
          {face.label}
        </button>
      ))}
    </div>
  );
}

export function PrismCard({
  card,
  cubeWrapRef,
  depth,
  onCardClick,
  rotation,
  step,
  totalFaces,
}: {
  card: Flashcard;
  cubeWrapRef: React.RefObject<HTMLDivElement>;
  depth: number;
  onCardClick: (event: React.MouseEvent<HTMLDivElement>) => void;
  rotation: number;
  step: number;
  totalFaces: number;
}) {
  return (
    <div ref={cubeWrapRef} className="relative select-none" style={{ height: "275px" }}>
      <div
        style={{
          position: "absolute",
          top: "28px",
          left: 0,
          right: 0,
          perspective: totalFaces <= 2 ? "900px" : `${depth * 5}px`,
        }}
        onClick={onCardClick}
      >
        <div
          style={{
            transformStyle: "preserve-3d",
            transform: `rotateY(${rotation}deg)`,
            transition: "transform 0.7s cubic-bezier(0.4, 0, 0.2, 1)",
            height: "220px",
            position: "relative",
            cursor: totalFaces > 1 ? "pointer" : "default",
          }}
        >
          {card.faces.map((face, index) => {
            const angle = index * step;
            const style = FACE_STYLES[index % FACE_STYLES.length];

            return (
              <div
                key={`${face.label}-${index}`}
                style={{
                  position: "absolute",
                  inset: 0,
                  transform: `rotateY(${angle}deg) translateZ(${depth}px)`,
                  backfaceVisibility: "hidden",
                }}
                className={`flex flex-col items-center justify-center rounded-2xl border p-6 text-center ${style.box}`}
              >
                <p className={`mb-3 text-xs font-medium uppercase tracking-widest ${style.label}`}>
                  {face.label}
                </p>
                <p className={`text-2xl font-medium leading-snug tracking-[-0.02em] ${style.text}`}>
                  {face.content}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function StudyCardNavigation({
  canGoBack,
  isLastCard,
  onNext,
  onPrev,
}: {
  canGoBack: boolean;
  isLastCard: boolean;
  onNext: () => void;
  onPrev: () => void;
}) {
  return (
    <div className="mt-6 flex items-center justify-between">
      <Button variant="outline" onClick={onPrev} disabled={!canGoBack}>
        <ChevronLeft size={16} className="mr-1" />
        Попередня
      </Button>
      <Button variant="outline" onClick={onNext}>
        {isLastCard ? (
          "Завершити"
        ) : (
          <>
            Наступна <ChevronRight size={16} className="ml-1" />
          </>
        )}
      </Button>
    </div>
  );
}
