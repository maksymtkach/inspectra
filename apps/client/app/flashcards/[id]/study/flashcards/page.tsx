"use client";

import { useEffect, useState, useCallback, useRef } from "react";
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
  { box: "border-slate-200 bg-white",       text: "text-neutral-950", label: "text-neutral-400" },
  { box: "border-teal-200 bg-teal-50",  text: "text-teal-900",  label: "text-teal-400" },
  { box: "border-slate-200 bg-slate-50",    text: "text-neutral-800", label: "text-neutral-400" },
  { box: "border-teal-100 bg-teal-100", text: "text-teal-800",  label: "text-teal-400" },
];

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
  const [depth, setDepth] = useState(80);
  const cubeWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ApiClient.flashcardSets.getById(id).then((s) => {
      setSet(s);
      setCards(s.cards);
    }).finally(() => setIsLoading(false));
  }, [id]);

  const card = cards[cardIndex];
  const totalFaces = card?.faces.length ?? 1;
  const step = totalFaces > 1 ? 360 / totalFaces : 360;

  // depth = apothem of regular N-gon with face width = container width
  // visual height = 220 * perspective/(perspective - depth) = 220 * 5/4 = 275px (constant)
  // so wrapper is always 275px, perspective container offset 28px from top
  useEffect(() => {
    const el = cubeWrapRef.current;
    if (!el) return;
    const calc = () => {
      const w = el.offsetWidth;
      setDepth(totalFaces <= 2 ? 80 : (w / 2) / Math.tan(Math.PI / totalFaces));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [totalFaces]);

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
    <div className="page-shell">
      <Breadcrumbs className="mb-5" items={[
        { label: "Картки", href: "/flashcards" },
        { label: set.title, href: `/flashcards/${id}` },
        { label: "Картки" },
      ]} />

      <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm font-medium text-neutral-950">{set.title}</p>
        <button
          onClick={toggleShuffle}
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

      {/* Progress */}
      <div className="mb-8">
        <div className="flex justify-between text-xs text-neutral-400 mb-1.5">
          <span className="font-mono">{cardIndex + 1} / {cards.length}</span>
          <span>
            {totalFaces > 1 ? "клік ліво/право — грань · " : ""}← → — картка
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-teal-500 transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {done ? (
        <div className="flex flex-col items-center gap-6 rounded-2xl border border-slate-200 py-16 text-center">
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
          {/* Face labels nav */}
          {totalFaces > 1 && (
            <div className="flex justify-center gap-1.5 mb-3">
              {card.faces.map((face, i) => (
                <button
                  key={i}
                  onClick={() => goToFace(i)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium uppercase tracking-widest transition-all ${
                    i === faceIndex
                      ? "bg-teal-500 text-white"
                      : "text-neutral-400 hover:text-teal-600"
                  }`}
                >
                  {face.label}
                </button>
              ))}
            </div>
          )}

          {/* Card — 3D prism for all face counts.
              visual height = 220 * perspective/(perspective−depth) = 220*(depth*5)/(depth*4) = 275px always.
              Outer div is 275px in document flow; perspective container sits at top=28px inside it,
              so the ±27px 3D bleed stays within the 275px wrapper and never overlaps siblings. */}
          <div ref={cubeWrapRef} className="select-none relative" style={{ height: "275px" }}>
            <div
              style={{ position: "absolute", top: "28px", left: 0, right: 0, perspective: totalFaces <= 2 ? "900px" : `${depth * 5}px` }}
              onClick={handleCardClick}
            >
              <div
                key={`cube-${cardIndex}`}
                style={{
                  transformStyle: "preserve-3d",
                  transform: `rotateY(${rotation}deg)`,
                  transition: "transform 0.7s cubic-bezier(0.4, 0, 0.2, 1)",
                  height: "220px",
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
                        transform: `rotateY(${angle}deg) translateZ(${depth}px)`,
                        backfaceVisibility: "hidden",
                      }}
                      className={`rounded-2xl border flex flex-col items-center justify-center p-6 text-center ${s.box}`}
                    >
                      <p className={`text-xs font-medium uppercase tracking-widest mb-3 ${s.label}`}>{face.label}</p>
                      <p className={`text-2xl font-medium tracking-[-0.02em] leading-snug ${s.text}`}>{face.content}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Card navigation */}
          <div className="flex items-center justify-between mt-6">
            <Button variant="outline" onClick={goPrev} disabled={cardIndex === 0}>
              <ChevronLeft size={16} className="mr-1" />
              Попередня
            </Button>
            <Button variant="outline" onClick={goNext}>
              {cardIndex < cards.length - 1 ? (
                <>Наступна <ChevronRight size={16} className="ml-1" /></>
              ) : "Завершити"}
            </Button>
          </div>
        </>
      )}
      </div>
    </div>
  );
}
