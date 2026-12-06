"use client";

import { useState, type FormEvent } from "react";
import { ApiClient } from "@/lib/api-client";
import { DetectorInputPanel, ChunkSummary, TechnicalDetails, VerdictPanel } from "@/components/detector/panels";
import { SectionLabel } from "@/components/ui";
import { buildExportPayload, getExportFileName, getWordCount } from "@/components/detector/shared";
import type { AiDetectionResult } from "@core/types";

export default function DetectorPage() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<AiDetectionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [exportMessage, setExportMessage] = useState("");

  async function handleDetect(event: FormEvent) {
    event.preventDefault();
    setError("");
    setResult(null);
    setIsLoading(true);

    try {
      const detection = await ApiClient.detector.detectText(text);
      setResult(detection);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не вдалося виконати аналіз",
      );
    } finally {
      setIsLoading(false);
    }
  }

  const wordCount = getWordCount(text);
  const chunkCount =
    result?.analysis?.chunk_count ?? result?.chunks?.length ?? 0;
  const exportPayload =
    result ? buildExportPayload(text, result, wordCount, chunkCount) : null;
  const exportJson = exportPayload
    ? JSON.stringify(exportPayload, null, 2)
    : "";

  async function handleCopyJson() {
    if (!exportJson) return;
    await navigator.clipboard.writeText(exportJson);
    setExportMessage("JSON результат скопійовано в буфер.");
  }

  function handleDownloadJson() {
    if (!exportJson) return;
    const blob = new Blob([exportJson], { type: "application/json" });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = getExportFileName();
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
    setExportMessage("JSON результат збережено у файл.");
  }

  return (
    <main>
      <div className="page-shell">
        <header className="mb-8 md:mb-10">
          <SectionLabel as="div" className="mb-1">Inspectra / аналіз тексту</SectionLabel>
          <h1 className="page-title">Детектор ШІ-тексту</h1>
          <p className="page-intro">
            Перевіряйте тексти на ознаки ШІ-генерації й отримуйте зрозумілий висновок разом із технічними сигналами моделей.
          </p>
        </header>

        <div className="grid gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_380px] min-[900px]:items-start">
          <section className={result ? "order-2 min-[900px]:order-1" : "order-1"}>
            <DetectorInputPanel
              chunkCount={chunkCount}
              error={error}
              isLoading={isLoading}
              onSubmit={(event) => void handleDetect(event)}
              setText={setText}
              text={text}
              wordCount={wordCount}
            />
          </section>

          <aside
            className={
              result
                ? "order-1 min-[900px]:order-2 min-[900px]:sticky min-[900px]:top-5"
                : "order-2 min-[900px]:sticky min-[900px]:top-5"
            }
          >
            <VerdictPanel
              exportMessage={exportMessage}
              onCopyJson={() => void handleCopyJson()}
              onDownloadJson={handleDownloadJson}
              result={result}
            />
            <TechnicalDetails result={result} />
            <ChunkSummary result={result} />
          </aside>
        </div>
      </div>
    </main>
  );
}
