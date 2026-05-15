"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, ChevronRight, RotateCcw, Shuffle } from "lucide-react";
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

const FACE_STYLES = [
  { box: "border-neutral-200 bg-white",       text: "text-neutral-950", label: "text-neutral-400" },
  { box: "border-neutral-950 bg-neutral-950", text: "text-white",       label: "text-neutral-500" },
  { box: "border-neutral-700 bg-neutral-800", text: "text-white",       label: "text-neutral-400" },
  { box: "border-neutral-500 bg-neutral-600", text: "text-white",       label: "text-neutral-400" },
];

const DEPTH = 180; // translateZ in px — cube "thickness"

export default function FlashcardsStudyPage() {
  const { id } = useParams<{ id: string }>();
  const [set, setSet] = useState<FlashcardSet | null>(null);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [faceIndex, setFaceIndex] = useState(0);
  const [rotation, setRotation] = useState(0); // cumulative Y rotation
  const [isLoading, setIsLoading] = useState(true);
  const [isShuffled, setIsShuffled] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    ApiClient.flashcardSets.getById(id).then((s) => {
      setSet(s);
      setCards(s.cards);
    }).finally(() => setIsLoading(false));
  }, [id]);

  const card = cards[cardIndex];
  const totalFaces = card?.faces.length ?? 1;
  const step = totalFaces > 1 ? 360 / totalFaces : 360;

  function goNextFace() {
    if (totalFaces < 2) return;
    setRotation((r) => r - step);
    setFaceIndex((i) => (i + 1) % totalFaces);
  }

  function goPrevFace() {
    if (totalFaces < 2) return;
    setRotation((r) => r + step);
    setFaceIndex((i) => (i - 1 + totalFaces) % totalFaces);
  }

  function goToFace(target: number) {
    if (target === faceIndex) return;
    let diff = target - faceIndex;
    if (Math.abs(diff) > totalFaces / 2) diff -= Math.sign(diff) * totalFaces;
    setRotation((r) => r - diff * step);
    setFaceIndex(target);
  }

  const goNext = useCallback(() => {
    if (cardIndex < cards.length - 1) {
      setCardIndex((i) => i + 1);
      setFaceIndex(0);
      setRotation(0);
    } else {
      setDone(true);
    }
  }, [cardIndex, cards.length]);

  const goPrev = useCallback(() => {
    if (cardIndex > 0) {
      setCardIndex((i) => i - 1);
      setFaceIndex(0);
      setRotation(0);
    }
  }, [cardIndex]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === " ") { e.preventDefault(); goNextFace(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev, faceIndex, totalFaces]);

  function restart() { setCardIndex(0); setFaceIndex(0); setRotation(0); setDone(false); }

  function toggleShuffle() {
    setCards(isShuffled ? set!.cards : shuffle(set!.cards));
    setIsShuffled((s) => !s);
    restart();
  }

  function handleCardClick(e: React.MouseEvent<HTMLDivElement>) {
    if (totalFaces < 2) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < rect.width / 2) goPrevFace();
    else goNextFace();
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;
  if (!set || cards.length === 0) return null;

  const progress = ((cardIndex + 1) / cards.length) * 100;

  return (
    <div className="page-shell max-w-2xl">
      <Breadcrumbs className="mb-5" items={[
        { label: "Картки", href: "/flashcards" },
        { label: set.title, href: `/flashcards/${id}` },
        { label: "Картки" },
      ]} />

      <div className="flex items-center justify-between mb-5">
        <p className="text-sm font-medium text-neutral-950">{set.title}</p>
        <button
          onClick={toggleShuffle}
          className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 border transition-colors ${
            isShuffled
              ? "border-neutral-950 bg-neutral-950 text-white"
              : "border-neutral-200 text-neutral-500 hover:border-neutral-950 hover:text-neutral-950"
          }`}
        >
          <Shuffle size={11} />
          Перемішати
        </button>
      </div>

      {/* Progress */}
      <div className="mb-8">
        <div className="flex justify-between text-xs text-neutral-400 mb-1.5">
          <span className="font-mono">{cardIndex + 1} / {cards.length}</span>
          <span>
            {totalFaces > 1 ? "клік ліво/право — грань · " : ""}← → — картка
          </span>
        </div>
        <div className="h-0.5 bg-neutral-100">
          <div className="h-0.5 bg-neutral-950 transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {done ? (
        <div className="flex flex-col items-center gap-6 py-16 text-center border border-neutral-200">
          <p className="text-2xl font-medium tracking-[-0.02em]">Набір завершено</p>
          <p className="text-neutral-500 text-sm">Усі {cards.length} карток пройдено</p>
          <div className="flex gap-3">
            <Button variant="outline" onClick={restart}>
              <RotateCcw size={13} className="mr-1.5" />
              Спочатку
            </Button>
            <Link href={`/flashcards/${id}`}><Button variant="primary">До набору</Button></Link>
          </div>
        </div>
      ) : (
        <>
          {/* Face dots */}
          {totalFaces > 1 && (
            <div className="flex justify-center gap-1.5 mb-5">
              {card.faces.map((_, i) => (
                <button
                  key={i}
                  onClick={() => goToFace(i)}
                  className={`h-1.5 rounded-full transition-all ${
                    i === faceIndex ? "w-6 bg-neutral-950" : "w-1.5 bg-neutral-200 hover:bg-neutral-400"
                  }`}
                />
              ))}
            </div>
          )}

          {/* 3D Cube */}
          <div
            className="relative select-none"
            style={{ perspective: "900px" }}
            onClick={handleCardClick}
          >
            {/* Directional hints */}
            {totalFaces > 1 && (
              <>
                <div className="absolute left-0 top-0 bottom-0 w-14 flex items-center justify-start pl-3 pointer-events-none z-10">
                  <ChevronLeft size={18} className="text-neutral-300" />
                </div>
                <div className="absolute right-0 top-0 bottom-0 w-14 flex items-center justify-end pr-3 pointer-events-none z-10">
                  <ChevronRight size={18} className="text-neutral-300" />
                </div>
              </>
            )}

            {/* Rotating cube */}
            <div
              key={`cube-${cardIndex}`}
              style={{
                transformStyle: "preserve-3d",
                transform: `rotateY(${rotation}deg)`,
                transition: "transform 0.45s cubic-bezier(0.4, 0, 0.2, 1)",
                height: "280px",
                position: "relative",
                cursor: totalFaces > 1 ? "pointer" : "default",
              }}
            >
              {card.faces.map((face, i) => {
                const angle = i * step;
                const s = FACE_STYLES[i % FACE_STYLES.length];
                return (
                  <div
                    key={i}
                    style={{
                      position: "absolute",
                      inset: 0,
                      transform: `rotateY(${angle}deg) translateZ(${DEPTH}px)`,
                      backfaceVisibility: "hidden",
                    }}
                    className={`border flex flex-col items-center justify-center p-8 text-center ${s.box}`}
                  >
                    <p className={`text-[10px] font-medium uppercase tracking-widest mb-4 ${s.label}`}>
                      {face.label}
                    </p>
                    <p className={`text-xl font-medium tracking-[-0.02em] leading-relaxed ${s.text}`}>
                      {face.content}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Adjacent face labels */}
          {totalFaces > 1 && (
            <div className="flex justify-between text-xs text-neutral-400 mt-3 px-1">
              <span>← {card.faces[(faceIndex - 1 + totalFaces) % totalFaces].label}</span>
              <span>{card.faces[(faceIndex + 1) % totalFaces].label} →</span>
            </div>
          )}

          {/* Card navigation */}
          <div className="flex items-center justify-between mt-6">
            <Button variant="outline" onClick={goPrev} disabled={cardIndex === 0}>
              <ChevronLeft size={16} />
            </Button>
            <Button variant="outline" onClick={goNext}>
              {cardIndex < cards.length - 1 ? <ChevronRight size={16} /> : "Завершити"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
