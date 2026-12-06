"use client";

import { Eye, Plus } from "lucide-react";
import { Button, Breadcrumbs } from "@/components/ui";
import { BuilderQuestionCard } from "@/components/tests-builder/question-card";
import {
  BasicInfoSection,
  SettingsSection,
} from "@/components/tests-builder/sections";
import { BuilderSidebar } from "@/components/tests-builder/sidebar";
import { useTestBuilder } from "@/components/tests-builder/use-test-builder";

export default function CreateTestPage() {
  const {
    activeSectionId,
    addOption,
    addQuestion,
    advancedQuestionIds,
    allowMultipleSubmissions,
    basicInfoCollapsed,
    changeQuestionType,
    description,
    descriptionQuestionIds,
    dragOverQuestionId,
    dragQuestionIdRef,
    draftNotice,
    duplicateQuestion,
    error,
    expandedQuestionId,
    formattedSavedAt,
    handlePointsBlur,
    handlePointsChange,
    handleSubmit,
    isPublic,
    isSubmitting,
    moveQuestion,
    pointsInputMap,
    previewBuilder,
    questions,
    registerSection,
    removeOption,
    removeQuestion,
    reorderQuestions,
    reviewSummary,
    saveDraft,
    scrollToSection,
    setAllowMultipleSubmissions,
    setBasicInfoCollapsed,
    setDescription,
    setDragOverQuestionId,
    setExpandedQuestionId,
    setIsPublic,
    setQuestionDescription,
    setQuestionRequired,
    setQuestionText,
    setScaleMax,
    setScaleMin,
    setSettingsCollapsed,
    setShuffleQuestions,
    setStrictModeEnabled,
    setTimeLimit,
    setTimeLimitEnabled,
    setTitle,
    settingsCollapsed,
    shuffleQuestions,
    strictModeEnabled,
    timeLimit,
    timeLimitEnabled,
    title,
    toggleAdvanced,
    toggleCorrectAnswer,
    toggleDescription,
    toggleQuestionExpansion,
    updateOption,
  } = useTestBuilder();

  return (
    <div className="page-shell py-6 md:py-8">
      <Breadcrumbs
        className="mb-5"
        items={[{ label: "Тести", href: "/tests" }, { label: "Новий тест" }]}
      />
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
            <span className="font-medium text-neutral-700">Чернетка</span>
            <span className="text-neutral-300">·</span>
            <span>{title.trim() || "Без назви"}</span>
            <span className="text-neutral-300">·</span>
            <span>{reviewSummary.totalQuestions} питань</span>
            <span>{reviewSummary.maxScore} балів</span>
            {formattedSavedAt ? (
              <>
                <span className="text-neutral-300">·</span>
                <span>збережено о {formattedSavedAt}</span>
              </>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={previewBuilder}
              title="Попередній перегляд"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span className="ml-1.5">Перегляд</span>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={saveDraft}>
              Зберегти чернетку
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Створення..." : "Створити тест"}
            </Button>
          </div>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-neutral-950 md:text-3xl">
            Конструктор тесту
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-neutral-600">
            Заповніть базову інформацію, додайте питання і перевірте параметри
            проходження перед створенням тесту.
          </p>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {draftNotice ? (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
            {draftNotice}
          </div>
        ) : null}

        <div className="grid items-start gap-5 xl:grid-cols-[230px_minmax(0,1fr)]">
          <BuilderSidebar
            activeSectionId={activeSectionId}
            onAddQuestion={addQuestion}
            onOpenQuestion={(draftId) => {
              setExpandedQuestionId(draftId);
              scrollToSection(`question-${draftId}`);
            }}
            onScrollToSection={scrollToSection}
            questions={questions}
            reviewSummary={reviewSummary}
          />

          <div className="space-y-5">
            <div ref={registerSection("basic-info")} data-section-id="basic-info">
              <BasicInfoSection
                basicInfoCollapsed={basicInfoCollapsed}
                description={description}
                onDescriptionChange={setDescription}
                onTitleChange={setTitle}
                onToggleCollapsed={() =>
                  setBasicInfoCollapsed((current) => !current)
                }
                title={title}
              />
            </div>

            <div
              ref={registerSection("questions")}
              data-section-id="questions"
              className="space-y-3"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-base font-medium text-neutral-950">
                  Питання
                </h2>
                <Button type="button" variant="outline" size="sm" onClick={addQuestion}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Додати питання
                </Button>
              </div>

              <div className="space-y-2">
                {questions.map((question, questionIndex) => (
                  <BuilderQuestionCard
                    key={question.draftId}
                    advancedQuestionIds={advancedQuestionIds}
                    descriptionQuestionIds={descriptionQuestionIds}
                    dragOverQuestionId={dragOverQuestionId}
                    dragQuestionIdRef={dragQuestionIdRef}
                    expandedQuestionId={expandedQuestionId}
                    isLastQuestion={questionIndex === questions.length - 1}
                    onAddOption={addOption}
                    onChangeQuestionType={changeQuestionType}
                    onDuplicateQuestion={duplicateQuestion}
                    onHandlePointsBlur={handlePointsBlur}
                    onHandlePointsChange={handlePointsChange}
                    onMoveQuestion={moveQuestion}
                    onQuestionDrop={() => undefined}
                    onRemoveOption={removeOption}
                    onRemoveQuestion={removeQuestion}
                    onReorderQuestions={reorderQuestions}
                    onSetQuestionDescription={setQuestionDescription}
                    onSetQuestionRequired={setQuestionRequired}
                    onSetQuestionText={setQuestionText}
                    onSetScaleMax={setScaleMax}
                    onSetScaleMin={setScaleMin}
                    onToggleAdvanced={toggleAdvanced}
                    onToggleCorrectAnswer={toggleCorrectAnswer}
                    onToggleDescription={toggleDescription}
                    onToggleExpansion={toggleQuestionExpansion}
                    onUpdateOption={updateOption}
                    pointsInputMap={pointsInputMap}
                    question={question}
                    questionIndex={questionIndex}
                    registerSection={registerSection}
                    setDragOverQuestionId={setDragOverQuestionId}
                  />
                ))}
              </div>

              <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <Button type="button" variant="outline" size="sm" onClick={addQuestion}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Додати питання
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Створення..." : "Створити тест"}
                </Button>
              </div>
            </div>

            <div ref={registerSection("settings")} data-section-id="settings">
              <SettingsSection
                allowMultipleSubmissions={allowMultipleSubmissions}
                isPublic={isPublic}
                onAllowMultipleSubmissionsChange={setAllowMultipleSubmissions}
                onIsPublicChange={setIsPublic}
                onSettingsCollapsedToggle={() =>
                  setSettingsCollapsed((current) => !current)
                }
                onShuffleQuestionsChange={setShuffleQuestions}
                onStrictModeEnabledChange={setStrictModeEnabled}
                onTimeLimitChange={setTimeLimit}
                onTimeLimitEnabledChange={setTimeLimitEnabled}
                settingsCollapsed={settingsCollapsed}
                shuffleQuestions={shuffleQuestions}
                strictModeEnabled={strictModeEnabled}
                timeLimit={timeLimit}
                timeLimitEnabled={timeLimitEnabled}
              />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
