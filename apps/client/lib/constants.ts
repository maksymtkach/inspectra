import type { QuestionType } from "@core/types";

// ---------------------------------------------------------------------------
// API routes
// ---------------------------------------------------------------------------

const TESTS_BASE = "/tests";
const FLASHCARD_SETS_BASE = "/flashcard-sets";

export const API_ROUTES = {
  auth: {
    register: "/auth/register",
    login: "/auth/login",
  },
  tests: {
    list: TESTS_BASE,
    byId: (testId: string) => `${TESTS_BASE}/${testId}`,
    submit: (testId: string) => `${TESTS_BASE}/${testId}/submit`,
    all: `${TESTS_BASE}/all`,
    mySubmissions: `${TESTS_BASE}/my-submissions`,
    mySubmissionForTest: (testId: string) => `${TESTS_BASE}/${testId}/my-submission`,
    submissions: (testId: string) => `${TESTS_BASE}/${testId}/submissions`,
    reviewAnswer: (testId: string, submissionId: string, answerId: string) =>
      `${TESTS_BASE}/${testId}/submissions/${submissionId}/answers/${answerId}/review`,
  },
  detector: {
    detect: "/detector",
  },
  flashcardSets: {
    all: `${FLASHCARD_SETS_BASE}/all`,
    list: FLASHCARD_SETS_BASE,
    byId: (setId: string) => `${FLASHCARD_SETS_BASE}/${setId}`,
  },
} as const;

// ---------------------------------------------------------------------------
// Session storage keys
// ---------------------------------------------------------------------------

export const SESSION_STORAGE_KEYS = {
  testSession: (testId: string) => `inspectra:test-session:${testId}`,
  testAnswers: (testId: string) => `inspectra:test-answers:${testId}`,
  testOrder: (testId: string) => `inspectra:test-order:${testId}`,
} as const;

// ---------------------------------------------------------------------------
// UI labels
// ---------------------------------------------------------------------------

/** Ukrainian labels for each question type shown in the test builder */
export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  "open-ended": "Розгорнута відповідь (ручна перевірка + AI-аналіз)",
  "short-text": "Коротка відповідь (автоматична перевірка)",
  "single-choice": "Один варіант",
  "multiple-choice": "Кілька варіантів",
  scale: "Шкала",
};

/** Ukrainian labels for human writing signals returned by the AI model */
export const HUMAN_SIGNAL_LABELS: Record<string, string> = {
  named_entities: "іменовані сутності",
  personal_perspective: "особиста позиція",
  concrete_details: "конкретні деталі",
  colloquial_language: "розмовна мова",
  emotional_language: "емоційна мова",
  first_person: "від першої особи",
  hedging: "невпевненість/застереження",
  typos: "природні помилки",
};
