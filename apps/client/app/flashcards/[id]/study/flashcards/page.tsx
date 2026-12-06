"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import {
  FaceTabs,
  PrismCard,
  StudyCardNavigation,
  StudyCompletion,
  StudyProgress,
  StudyToolbar,
} from "@/components/flashcards-study/sections";
import { shuffle } from "@/components/flashcards-study/shared";
import { Breadcrumbs } from "@/components/ui";
import type { Flashcard, FlashcardSet } from "@core/types";

export default function FlashcardsStudyPage() {
  const { id } = useParams<{ id: string }>();
  const [set, setSet] = useState<FlashcardSet | null>(null);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [faceIndex, setFaceIndex] = useState(0);
  const [rotation, setRotation] = useState(0);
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
      <StudyToolbar
        isShuffled={isShuffled}
        onToggleShuffle={toggleShuffle}
        title={set.title}
      />

      <StudyProgress
        cardIndex={cardIndex}
        progress={progress}
        totalCards={cards.length}
        totalFaces={totalFaces}
      />

      {done ? (
        <StudyCompletion
          cardCount={cards.length}
          onRestart={restart}
          setId={id}
        />
      ) : (
        <>
          <FaceTabs
            activeFaceIndex={faceIndex}
            card={card}
            onSelectFace={goToFace}
          />

          <PrismCard
            card={card}
            cubeWrapRef={cubeWrapRef}
            depth={depth}
            onCardClick={handleCardClick}
            rotation={rotation}
            step={step}
            totalFaces={totalFaces}
          />

          <StudyCardNavigation
            canGoBack={cardIndex > 0}
            isLastCard={cardIndex >= cards.length - 1}
            onNext={goNext}
            onPrev={goPrev}
          />
        </>
      )}
      </div>
    </div>
  );
}
