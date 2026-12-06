"use client";

import Link from "next/link";
import { Breadcrumbs, Button, Card, SectionLabel } from "@/components/ui";
import { QuestionAnswerField, QuestionPreviewField } from "@/components/tests/question-fields";
import { completionStatusLabel, formatDuration, reviewStatusLabel, totalPoints, type AnswerMap } from "@/components/tests/shared";
import type { AnswerValue, Question, SubmissionCompletionReason, Test, TestSubmission } from "@core/types";
import { QUESTION_TYPES } from "@core/constants";

export function TimerPanel({
  remainingSeconds,
  totalSeconds,
}: {
  remainingSeconds: number;
  totalSeconds: number;
}) {
  const isLow = remainingSeconds <= Math.min(60, Math.floor(totalSeconds * 0.15));

  return (
    <div
      className={`rounded-xl border px-4 py-3 ${
        isLow
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-slate-200 bg-white text-slate-700"
      }`}
    >
      <SectionLabel as="div" className={isLow ? "text-red-500" : ""}>
        Таймер тесту
      </SectionLabel>
      <p className="mt-2 font-mono text-2xl tracking-[-0.03em]">
        {formatDuration(remainingSeconds)}
      </p>
      <p className="mt-1 text-xs text-slate-400">
        Час відраховується від моменту початку проходження.
      </p>
    </div>
  );
}

export function StrictExitState({ test }: { test: Test }) {
  return (
    <div className="page-shell">
      <Breadcrumbs className="mb-5" items={[{ label: "Тести", href: "/tests" }, { label: test.title }]} />
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 pt-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
          <span className="text-xl text-red-600">!</span>
        </div>
        <h1 className="text-xl font-semibold tracking-[-0.02em] text-neutral-950">Сесію завершено</h1>
        <p className="text-sm leading-6 text-neutral-500">
          Ви перейшли на іншу вкладку під час проходження тесту з контролем вкладок.
          Відповіді надіслано автоматично.
        </p>
      </div>
    </div>
  );
}

export function TestLobby({
  test,
  onStart,
}: {
  test: Test;
  onStart: () => void;
}) {
  return (
    <div className="page-shell">
      <Breadcrumbs className="mb-5" items={[{ label: "Тести", href: "/tests" }, { label: test.title }]} />
      <div className="mx-auto max-w-xl pt-8">
        <SectionLabel as="div" className="mb-2">
          {test.ownerName ? `Тест від ${test.ownerName}` : "Проходження тесту"}
        </SectionLabel>
        <h1 className="mb-3 text-2xl font-semibold tracking-[-0.02em] text-neutral-950">{test.title}</h1>
        {test.description && <p className="mb-6 text-sm leading-6 text-neutral-500">{test.description}</p>}

        <div className="mb-8 flex flex-wrap gap-2 text-xs text-slate-600">
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5">
            {test.questions.length} питань
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5">
            До {totalPoints(test)} балів
          </span>
          {test.timeLimit && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-700">
              Ліміт {test.timeLimit} хв
            </span>
          )}
          {test.strictModeEnabled && (
            <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-red-700">
              Контроль вкладок
            </span>
          )}
        </div>

        <div className="mb-8 rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm leading-6 text-slate-600">
          {test.timeLimit && (
            <p>Таймер почне відраховувати час після натискання кнопки нижче.</p>
          )}
          {test.strictModeEnabled && (
            <p className="mt-1 text-amber-700">
              Увага: перехід на іншу вкладку або закриття сторінки завершить сесію і надішле поточні відповіді.
            </p>
          )}
          {!test.timeLimit && !test.strictModeEnabled && (
            <p>Відповідайте у зручному темпі. Відповіді зберігаються при оновленні сторінки.</p>
          )}
        </div>

        <Button variant="primary" onClick={onStart}>
          Розпочати тест
        </Button>
      </div>
    </div>
  );
}

export function OwnerPreviewState({
  test,
  testId,
}: {
  test: Test;
  testId: string;
}) {
  return (
    <div className="page-shell">
      <Breadcrumbs className="mb-5" items={[{ label: "Тести", href: "/tests" }, { label: test.title }]} />
      <div className="page-heading flex items-start justify-between gap-4">
        <div>
          <SectionLabel as="div" className="mb-1">Перегляд тесту</SectionLabel>
          <h1 className="page-title">{test.title}</h1>
          {test.description && <p className="page-intro">{test.description}</p>}
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">{test.questions.length} питань</span>
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">До {totalPoints(test)} балів</span>
            {test.timeLimit && <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">Ліміт {test.timeLimit} хв</span>}
            {test.strictModeEnabled && <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-red-700">Контроль вкладок</span>}
            {test.isPublic
              ? <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-teal-700">Публічний</span>
              : <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-400">Приватний</span>}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link href={`/tests/${testId}/edit`}><Button variant="outline" size="sm">Редагувати</Button></Link>
          <Link href={`/tests/${testId}/results`}><Button variant="outline" size="sm">Здачі</Button></Link>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {test.questions.map((question, index) => (
          <Card key={question.id} padding="none" className="section-card">
            <div className="section-card-body">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <SectionLabel as="div" className="mb-1">Питання {index + 1}</SectionLabel>
                  <h2 className="text-xl font-medium tracking-[-0.02em] text-neutral-950">{question.text}</h2>
                  {question.description && <p className="mt-2 text-sm leading-6 text-neutral-500">{question.description}</p>}
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">{question.points} балів</span>
                  {!question.required && <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">Необов&apos;язкове</span>}
                </div>
              </div>

              <QuestionPreviewField question={question} />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function SubmissionSummaryState({
  test,
  submission,
}: {
  test: Test;
  submission: TestSubmission;
}) {
  return (
    <div className="page-shell">
      <Breadcrumbs className="mb-5" items={[{ label: "Тести", href: "/tests" }, { label: test.title }]} />
      <div className="page-heading">
        <SectionLabel as="div" className="mb-1">
          Тест завершено
        </SectionLabel>
        <h1 className="page-title">{test.title}</h1>
        <p className="page-intro">
          Відповіді збережено. Нижче показано підсумок проходження і зафіксовані відповіді.
        </p>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-4">
        <Card padding="lg" className="section-card">
          <SectionLabel as="div">Статус</SectionLabel>
          <p className="mt-2 text-lg font-medium text-neutral-950">
            {completionStatusLabel(submission.completionReason)}
          </p>
        </Card>
        <Card padding="lg" className="section-card">
          <SectionLabel as="div">Результат</SectionLabel>
          <p className="mt-2 text-lg font-medium text-neutral-950">
            {submission.score}/{submission.maxScore} балів
          </p>
        </Card>
        <Card padding="lg" className="section-card">
          <SectionLabel as="div">Час</SectionLabel>
          <p className="mt-2 text-lg font-medium text-neutral-950">
            {submission.timeSpentSeconds ? formatDuration(submission.timeSpentSeconds) : "—"}
          </p>
        </Card>
        <Card padding="lg" className="section-card">
          <SectionLabel as="div">Перевірка</SectionLabel>
          <p className="mt-2 text-lg font-medium text-neutral-950">
            {reviewStatusLabel(submission.reviewStatus)}
          </p>
        </Card>
      </div>

      <div className="flex flex-col gap-4">
        {submission.answers.map((answer, index) => {
          const question = test.questions.find((item) => item.id === answer.questionId);
          const formattedValue = Array.isArray(answer.value) ? answer.value.join(", ") : answer.value;

          return (
            <Card key={answer.id} padding="lg" className="section-card">
              <SectionLabel as="div" className="mb-2">
                Питання {index + 1}
              </SectionLabel>
              <h2 className="text-lg font-medium tracking-[-0.02em] text-neutral-950">
                {question?.text}
              </h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-neutral-700">
                {formattedValue || "—"}
              </p>

              {(answer.awardedPoints !== undefined || answer.isCorrect !== undefined) && (
                <div className="mt-4 flex flex-wrap gap-2 text-sm">
                  <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
                    Балів: {answer.awardedPoints ?? 0}
                  </span>
                  {answer.isCorrect !== undefined && (
                    <span
                      className={`rounded-xl border px-3 py-2 ${
                        answer.isCorrect
                          ? "border-green-200 bg-green-50 text-green-700"
                          : "border-red-200 bg-red-50 text-red-700"
                      }`}
                    >
                      {answer.isCorrect ? "Правильно" : "Неправильно"}
                    </span>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function ActiveTestState({
  test,
  displayedQuestions,
  answers,
  error,
  expiredNotice,
  isSubmitting,
  remainingSeconds,
  totalTimeSeconds,
  onAnswerChange,
  onMultipleChoiceChange,
  onPaste,
  onSubmit,
  onTextAnswerChange,
}: {
  test: Test;
  displayedQuestions: Question[];
  answers: AnswerMap;
  error: string;
  expiredNotice: boolean;
  isSubmitting: boolean;
  remainingSeconds: number | null;
  totalTimeSeconds: number | null;
  onAnswerChange: (questionId: string, value: AnswerValue) => void;
  onMultipleChoiceChange: (questionId: string, option: string, checked: boolean) => void;
  onPaste: (questionId: string) => void;
  onSubmit: (event?: React.FormEvent) => void;
  onTextAnswerChange: (questionId: string, value: string) => void;
}) {
  return (
    <div className="page-shell">
      <Breadcrumbs className="mb-5" items={[{ label: "Тести", href: "/tests" }, { label: test.title }]} />
      <div className="page-heading">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start">
          <div>
            <SectionLabel as="div" className="mb-1">
              {test.ownerName ? `Тест від ${test.ownerName}` : "Проходження тесту"}
            </SectionLabel>
            <h1 className="page-title">{test.title}</h1>
            {test.description && <p className="page-intro">{test.description}</p>}

            <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-500">
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">
                {displayedQuestions.length} питань
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">
                До {totalPoints(test)} балів
              </span>
              {test.timeLimit && (
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">
                  Ліміт {test.timeLimit} хв
                </span>
              )}
              {test.strictModeEnabled && (
                <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-red-700">
                  Контроль вкладок
                </span>
              )}
            </div>
          </div>

          {totalTimeSeconds && remainingSeconds !== null && (
            <TimerPanel remainingSeconds={remainingSeconds} totalSeconds={totalTimeSeconds} />
          )}
        </div>
      </div>

      {expiredNotice && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Час вичерпано. Відповіді надсилаються автоматично.
        </div>
      )}

      {test.strictModeEnabled && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Увімкнено контроль вкладок: перехід на іншу сторінку завершує сесію і надсилає поточні відповіді.
        </div>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        {displayedQuestions.map((question, index) => {
          const currentValue = answers[question.id] ?? (question.type === QUESTION_TYPES.MULTIPLE_CHOICE ? [] : "");

          return (
            <Card key={question.id} padding="none" className="section-card">
              <div className="section-card-body">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <SectionLabel as="div" className="mb-1">
                      Питання {index + 1}
                    </SectionLabel>
                    <h2 className="text-xl font-medium tracking-[-0.02em] text-neutral-950">
                      {question.text}
                    </h2>
                    {question.description && (
                      <p className="mt-2 text-sm leading-6 text-neutral-500">
                        {question.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
                      {question.points} балів
                    </span>
                    {!question.required && (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
                        Необов&apos;язкове
                      </span>
                    )}
                  </div>
                </div>

                <QuestionAnswerField
                  question={question}
                  value={currentValue}
                  onAnswerChange={onAnswerChange}
                  onTextAnswerChange={onTextAnswerChange}
                  onMultipleChoiceChange={onMultipleChoiceChange}
                  onPaste={onPaste}
                />
              </div>
            </Card>
          );
        })}

        <div className="flex flex-col gap-3 border-t border-neutral-200 pt-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          <div className="flex justify-end">
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? "Надсилання..." : "Надіслати відповіді"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
