"use client";

import { useParams } from "next/navigation";
import { getUserId } from "@/lib/auth-token";
import {
  ActiveTestState,
  OwnerPreviewState,
  StrictExitState,
  SubmissionSummaryState,
  TestLobby,
} from "@/components/tests/test-states";
import { useTestSession } from "@/components/tests/use-test-session";

export default function TestPage() {
  const { id: testId } = useParams<{ id: string }>();
  const {
    answers,
    authed,
    displayedQuestions,
    error,
    expiredNotice,
    handleMultipleChoiceChange,
    handleStart,
    handleSubmit,
    handleTextAnswerChange,
    isLoading,
    isSubmitting,
    remainingSeconds,
    started,
    strictExited,
    submission,
    test,
    totalTimeSeconds,
    typing,
    updateAnswer,
  } = useTestSession(testId);

  if (!authed) return null;

  if (isLoading) {
    return <div className="page-shell text-sm text-neutral-400">Завантаження тесту...</div>;
  }

  if (!test) {
    return <div className="page-shell text-sm text-red-500">{error || "Тест не знайдено"}</div>;
  }

  if (test.ownerId === getUserId()) {
    return <OwnerPreviewState test={test} testId={testId} />;
  }

  if (strictExited) {
    return <StrictExitState test={test} />;
  }

  if (submission) {
    return <SubmissionSummaryState test={test} submission={submission} />;
  }

  if (!started) {
    return <TestLobby test={test} onStart={handleStart} />;
  }

  return (
    <ActiveTestState
      test={test}
      displayedQuestions={displayedQuestions}
      answers={answers}
      error={error}
      expiredNotice={expiredNotice}
      isSubmitting={isSubmitting}
      remainingSeconds={remainingSeconds}
      totalTimeSeconds={totalTimeSeconds}
      onAnswerChange={updateAnswer}
      onMultipleChoiceChange={handleMultipleChoiceChange}
      onPaste={(questionId) => typing.onPaste(questionId)}
      onSubmit={(event) => void handleSubmit(event)}
      onTextAnswerChange={handleTextAnswerChange}
    />
  );
}
