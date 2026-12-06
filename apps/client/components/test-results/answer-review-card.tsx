"use client";

import { useState } from "react";
import { HUMAN_SIGNAL_LABELS } from "@/lib/constants";
import { Badge, Button, Input, Textarea } from "@/components/ui";
import {
  typingStats,
  type ReviewDraft,
} from "@/components/test-results/shared";
import { MANUAL_REVIEW_STATUS } from "@core/constants";
import { isManualReviewQuestion } from "@core/utils";
import type {
  Answer,
  Question,
  QuestionTypingHistory,
  TestSubmission,
} from "@core/types";

function TypingTimeline({ history }: { history: QuestionTypingHistory }) {
  const bucketCount = 60;
  const stats = typingStats(history);

  if (!history.events.length || history.totalMs === 0) return null;

  const buckets: Array<"type" | "paste" | "delete" | "idle"> = Array(
    bucketCount
  ).fill("idle");

  history.events.forEach((event) => {
    const index = Math.min(
      bucketCount - 1,
      Math.floor((event.t / history.totalMs) * bucketCount)
    );

    if (buckets[index] === "idle" || event.type === "paste") {
      buckets[index] = event.type;
    }
  });

  const bucketColors: Record<string, string> = {
    idle: "bg-neutral-100",
    type: "bg-green-400",
    paste: "bg-orange-400",
    delete: "bg-neutral-300",
  };

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">
          Динаміка набору тексту
        </span>
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm bg-green-400" />
            набір
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm bg-orange-400" />
            вставка
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm bg-slate-300" />
            видалення
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm border border-slate-200 bg-slate-100" />
            пауза
          </span>
        </div>
      </div>
      <div className="flex h-3 gap-px overflow-hidden">
        {buckets.map((bucket, index) => (
          <div key={index} className={`flex-1 ${bucketColors[bucket]}`} />
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-neutral-400">
        {stats.wpm > 0 && <span>~{stats.wpm} слів/хв</span>}
        <span>{stats.deleteCount} виправлень</span>
        {stats.pasteCount > 0 && (
          <span className="text-orange-500">
            {stats.pasteCount} вставок · {Math.round(stats.pasteRatio * 100)}%
            тексту
          </span>
        )}
      </div>
    </div>
  );
}

function DetectionSummary({ answer }: { answer: Answer }) {
  const result = answer.aiDetectionResult;
  if (!result) return null;

  const variant =
    result.label === "ai"
      ? "ai"
      : result.label === "uncertain"
        ? "uncertain"
        : "human";
  const verdictLabel =
    result.label === "ai"
      ? "Згенеровано ШІ"
      : result.label === "uncertain"
        ? "Невизначено"
        : "Людський текст";
  const aiPercent = Math.round(result.probability * 100);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant={variant}>{verdictLabel}</Badge>
      <span className="text-xs text-neutral-500">
        ймовірність ШІ:{" "}
        <span className="font-medium text-neutral-700">{aiPercent}%</span>
      </span>
      {result.confidence !== null && (
        <span className="text-xs text-neutral-400">
          · впевненість моделі: {Math.round(result.confidence * 100)}%
        </span>
      )}
    </div>
  );
}

function DetectionDetails({ answer }: { answer: Answer }) {
  const [expanded, setExpanded] = useState(false);
  const result = answer.aiDetectionResult;
  if (!result) return null;

  const wordCountMatch = result.explanation?.match(/(\d+)\s+слів/);
  const wordCount = wordCountMatch ? Number(wordCountMatch[1]) : null;
  const aiPercent = Math.round(result.probability * 100);
  const confidencePercent =
    result.confidence !== null ? Math.round(result.confidence * 100) : null;
  const suspiciousChunks =
    result.chunks?.filter((chunk) => chunk.disagreement || chunk.ensemble >= 0.55) ??
    [];

  return (
    <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
      <button
        type="button"
        onClick={() => setExpanded((current) => !current)}
        className="flex w-full items-center justify-between px-3 py-2 text-left transition-colors hover:bg-slate-50"
      >
        <span className="text-xs font-medium text-slate-600">
          Детальний AI-аналіз
        </span>
        <span className="text-xs text-slate-400">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-slate-200 p-3">
          <div className="flex flex-wrap gap-2">
            <MetricChip
              label="AI-ймовірність"
              value={`${aiPercent}%`}
              valueClassName={
                aiPercent >= 70
                  ? "text-red-600"
                  : aiPercent >= 40
                    ? "text-yellow-600"
                    : "text-green-600"
              }
            />
            {confidencePercent !== null && (
              <MetricChip
                label="Впевненість"
                value={`${confidencePercent}%`}
              />
            )}
            {wordCount !== null && (
              <MetricChip label="Слів" value={String(wordCount)} />
            )}
          </div>

          {result.warnings && result.warnings.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {result.warnings.map((warning) => (
                <span
                  key={warning}
                  className="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-amber-700"
                >
                  ⚠ {warning}
                </span>
              ))}
            </div>
          )}

          {result.analysis?.human_signals_detected?.length ? (
            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-500">
                Людські сигнали
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.analysis.human_signals_detected.map((signal) => (
                  <span
                    key={signal}
                    className="rounded-full border border-green-200 bg-green-50 px-2 py-1 text-xs text-green-700"
                  >
                    {HUMAN_SIGNAL_LABELS[signal] ?? signal}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {suspiciousChunks.length > 0 && (
            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-500">
                Підозрілі фрагменти
              </div>
              <div className="space-y-2">
                {suspiciousChunks.slice(0, 3).map((chunk) => {
                  const percent = Math.round(chunk.ensemble * 100);
                  const barColor =
                    percent >= 80
                      ? "bg-red-400"
                      : percent >= 60
                        ? "bg-orange-400"
                        : "bg-yellow-400";
                  const textColor =
                    percent >= 80
                      ? "text-red-600"
                      : percent >= 60
                        ? "text-orange-600"
                        : "text-yellow-600";

                  return (
                    <div
                      key={chunk.index}
                      className="rounded-xl border border-slate-200 bg-white p-2.5"
                    >
                      <div className="mb-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <span
                          className={`text-xs font-medium tabular-nums ${textColor}`}
                        >
                          {percent}% AI
                        </span>
                      </div>
                      <p className="text-xs leading-5 text-slate-700">
                        {chunk.text}
                      </p>
                      {chunk.style_notes.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {chunk.style_notes.map((note) => (
                            <span
                              key={note}
                              className="rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs text-slate-500"
                            >
                              {note}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MetricChip({
  label,
  value,
  valueClassName = "text-slate-700",
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
      <span className="text-xs text-slate-500">{label}</span>
      <span className={`text-sm font-semibold ${valueClassName}`}>{value}</span>
    </div>
  );
}

export function AnswerReviewCard({
  submission,
  question,
  answer,
  draft,
  savingAnswerId,
  onDraftChange,
  onSave,
}: {
  submission: TestSubmission;
  question: Question;
  answer: Answer;
  draft: ReviewDraft;
  savingAnswerId: string | null;
  onDraftChange: (
    answerId: string,
    field: "awardedPoints" | "teacherFeedback",
    value: string
  ) => void;
  onSave: (submissionId: string, answerId: string) => Promise<void>;
}) {
  const formattedValue = Array.isArray(answer.value)
    ? answer.value.join(", ")
    : answer.value || "—";
  const needsManualReview = isManualReviewQuestion(question.type);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-xs font-medium text-slate-500">
            {question.text}
          </p>
          <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">
            {formattedValue}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-xs tabular-nums text-slate-600">
            {answer.awardedPoints ?? 0}/{answer.maxPoints ?? question.points} б
          </span>
          {needsManualReview ? (
            <Badge
              variant={
                answer.manualReviewStatus === MANUAL_REVIEW_STATUS.CHECKED
                  ? "success"
                  : "warning"
              }
            >
              {answer.manualReviewStatus === MANUAL_REVIEW_STATUS.CHECKED
                ? "перевірено"
                : "очікує"}
            </Badge>
          ) : answer.isCorrect !== undefined ? (
            <Badge variant={answer.isCorrect ? "success" : "warning"}>
              {answer.isCorrect ? "правильно" : "неправильно"}
            </Badge>
          ) : null}
        </div>
      </div>

      {answer.aiDetectionResult && (
        <div className="mt-2">
          <DetectionSummary answer={answer} />
          <DetectionDetails answer={answer} />
        </div>
      )}

      {answer.typingHistory && <TypingTimeline history={answer.typingHistory} />}

      {needsManualReview && (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="grid gap-3 md:grid-cols-[100px_minmax(0,1fr)_auto] md:items-end">
            <div>
              <p className="mb-1 text-xs font-medium text-slate-500">Бали</p>
              <Input
                type="number"
                min={0}
                max={question.points}
                value={draft.awardedPoints}
                onChange={(event) =>
                  onDraftChange(
                    answer.id,
                    "awardedPoints",
                    event.target.value
                  )
                }
              />
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-slate-500">
                Коментар
              </p>
              <Textarea
                rows={2}
                value={draft.teacherFeedback}
                onChange={(event) =>
                  onDraftChange(
                    answer.id,
                    "teacherFeedback",
                    event.target.value
                  )
                }
                placeholder="Необов'язковий коментар"
              />
            </div>
            <Button
              type="button"
              variant="primary"
              onClick={() => void onSave(submission.id, answer.id)}
              disabled={savingAnswerId === answer.id}
            >
              {savingAnswerId === answer.id ? "..." : "Зберегти"}
            </Button>
          </div>
          {answer.teacherFeedback && (
            <p className="mt-2 text-xs text-neutral-400">
              Поточний коментар: {answer.teacherFeedback}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
