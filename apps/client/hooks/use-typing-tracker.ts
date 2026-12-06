import { useRef } from "react";
import type { QuestionTypingHistory, TypingEvent } from "@core/types";

export function useTypingTracker() {
  const eventsRef = useRef<Record<string, TypingEvent[]>>({});
  const startRef = useRef<Record<string, number>>({});
  const prevLengthRef = useRef<Record<string, number>>({});
  const nextIsPasteRef = useRef<Record<string, boolean>>({});

  function onPaste(questionId: string) {
    nextIsPasteRef.current[questionId] = true;
  }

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

  function getHistory(questionId: string): QuestionTypingHistory | undefined {
    const events = eventsRef.current[questionId];
    if (!events?.length) return undefined;
    return { events, totalMs: events[events.length - 1].t };
  }

  return { onPaste, onInput, getHistory };
}
