import type {
  AiDetectionResult,
  AuthToken,
  CreateFlashcardSetRequest,
  CreateTestRequest,
  FlashcardSet,
  ReviewAnswerRequest,
  SubmitTestRequest,
  Test,
  TestSubmission,
  UpdateFlashcardSetRequest,
  UpdateTestRequest,
  User,
} from "@core/types";
import { getAuthToken } from "./auth-token";
import { API_ROUTES } from "./constants";
import { getRequiredPublicEnv } from "./env";

const BACKEND_URL = getRequiredPublicEnv("NEXT_PUBLIC_BACKEND_URL");

async function request<TBody, TResponse>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: TBody,
  withAuth = false
): Promise<TResponse> {
  const headers: Record<string, string> = {};

  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (withAuth) {
    const token = getAuthToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${BACKEND_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (method === "DELETE" && response.status === 204) return undefined as TResponse;

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ error: "Request failed" }));
    throw new Error(errorBody.error ?? `Request failed with status ${response.status}`);
  }

  return response.json() as Promise<TResponse>;
}

export const ApiClient = {
  auth: {
    register: (name: string, email: string, password: string) =>
      request<{ name: string; email: string; password: string }, User>(
        "POST",
        API_ROUTES.auth.register,
        { name, email, password }
      ),

    login: (email: string, password: string) =>
      request<{ email: string; password: string }, AuthToken>(
        "POST",
        API_ROUTES.auth.login,
        { email, password }
      ),
  },

  tests: {
    getAllPublic: (q?: string) =>
      request<never, Test[]>("GET", q ? `${API_ROUTES.tests.all}?q=${encodeURIComponent(q)}` : API_ROUTES.tests.all),

    getAll: () =>
      request<never, Test[]>("GET", API_ROUTES.tests.list, undefined, true),

    getById: (testId: string) =>
      request<never, Test>("GET", API_ROUTES.tests.byId(testId)),

    create: (payload: CreateTestRequest) =>
      request<CreateTestRequest, Test>("POST", API_ROUTES.tests.list, payload, true),

    update: (testId: string, payload: UpdateTestRequest) =>
      request<UpdateTestRequest, Test>("PATCH", API_ROUTES.tests.byId(testId), payload, true),

    delete: (testId: string) =>
      request<never, void>("DELETE", API_ROUTES.tests.byId(testId), undefined, true),

    submit: (testId: string, payload: SubmitTestRequest) =>
      request<SubmitTestRequest, TestSubmission>("POST", API_ROUTES.tests.submit(testId), payload, true),

    getSubmissions: (testId: string) =>
      request<never, { test: Test; submissions: TestSubmission[] }>(
        "GET",
        API_ROUTES.tests.submissions(testId),
        undefined,
        true
      ),

    getMySubmissions: () =>
      request<never, (TestSubmission & { testTitle: string })[]>(
        "GET",
        API_ROUTES.tests.mySubmissions,
        undefined,
        true
      ),

    getMySubmissionForTest: (testId: string) =>
      request<never, TestSubmission | null>("GET", API_ROUTES.tests.mySubmissionForTest(testId), undefined, true),

    reviewAnswer: (
      testId: string,
      submissionId: string,
      answerId: string,
      payload: ReviewAnswerRequest
    ) =>
      request<ReviewAnswerRequest, TestSubmission>(
        "PATCH",
        API_ROUTES.tests.reviewAnswer(testId, submissionId, answerId),
        payload,
        true
      ),
  },

  detector: {
    detectText: (text: string) =>
      request<{ text: string }, AiDetectionResult>("POST", API_ROUTES.detector.detect, { text }),
  },

  flashcardSets: {
    getAllPublic: (q?: string) =>
      request<never, FlashcardSet[]>("GET", q ? `${API_ROUTES.flashcardSets.all}?q=${encodeURIComponent(q)}` : API_ROUTES.flashcardSets.all),

    getAll: () =>
      request<never, FlashcardSet[]>("GET", API_ROUTES.flashcardSets.list, undefined, true),

    getById: (setId: string) =>
      request<never, FlashcardSet>("GET", API_ROUTES.flashcardSets.byId(setId), undefined, true),

    create: (payload: CreateFlashcardSetRequest) =>
      request<CreateFlashcardSetRequest, FlashcardSet>(
        "POST",
        API_ROUTES.flashcardSets.list,
        payload,
        true
      ),

    update: (setId: string, payload: UpdateFlashcardSetRequest) =>
      request<UpdateFlashcardSetRequest, FlashcardSet>(
        "PATCH",
        API_ROUTES.flashcardSets.byId(setId),
        payload,
        true
      ),

    delete: (setId: string) =>
      request<never, void>("DELETE", API_ROUTES.flashcardSets.byId(setId), undefined, true),

    duplicate: (setId: string) =>
      request<never, FlashcardSet>("POST", `${API_ROUTES.flashcardSets.byId(setId)}/duplicate`, undefined, true),
  },
};
