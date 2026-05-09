import { useRef } from "react";
import type { QuestionTypingHistory, TypingEvent } from "@core/types";

/** Tracks per-question typing events (type / paste / delete) for AI analysis */
export function useTypingTracker() {
  const eventsRef = useRef<Record<string, TypingEvent[]>>({});
  const startRef = useRef<Record<string, number>>({});
  const prevLengthRef = useRef<Record<string, number>>({});
  const nextIsPasteRef = useRef<Record<string, boolean>>({});

  /** Call this from an onPaste handler before the value changes */
  function onPaste(questionId: string) {
    nextIsPasteRef.current[questionId] = true;
  }

  /** Call this from an onChange handler with the new textarea/input value */
  function onInput(questionId: string, newValue: string) {
    const now = Date.now();

    if (!startRef.current[questionId]) {
      startRef.current[questionId] = now;
      eventsRef.current[questionId] = [];
      prevLengthRef.current[questionId] = 0;
    }

    const delta = newValue.length - (prevLengthRef.current[questionId] ?? 0);
    prevLengthRef.current[questionId] = newValue.length;

    if (delta === 0) return;

    const isPaste = delta > 0 && (nextIsPasteRef.current[questionId] ?? false);
    nextIsPasteRef.current[questionId] = false;

    const eventType: TypingEvent["type"] = delta < 0 ? "delete" : isPaste ? "paste" : "type";

    eventsRef.current[questionId] = [
      ...(eventsRef.current[questionId] ?? []),
      { t: now - startRef.current[questionId], type: eventType, delta },
    ];
  }

  /** Returns the captured history for a question, or undefined if no events were recorded */
  function getHistory(questionId: string): QuestionTypingHistory | undefined {
    const events = eventsRef.current[questionId];
    if (!events?.length) return undefined;
    return { events, totalMs: events[events.length - 1].t };
  }

  return { onPaste, onInput, getHistory };
}
