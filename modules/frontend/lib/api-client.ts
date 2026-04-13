import type { Test, CreateTestRequest, TestSubmission, SubmitTestRequest, AuthToken, AiDetectionResult } from "@core/types";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3001";

async function post<TBody, TResponse>(path: string, body: TBody): Promise<TResponse> {
  const response = await fetch(`${BACKEND_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json() as Promise<TResponse>;
}

async function get<TResponse>(path: string): Promise<TResponse> {
  const response = await fetch(`${BACKEND_URL}${path}`);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json() as Promise<TResponse>;
}

export const ApiClient = {
  auth: {
    login: (email: string, password: string) =>
      post<{ email: string; password: string }, AuthToken>("/auth/login", { email, password }),

    register: (name: string, email: string, password: string) =>
      post<{ name: string; email: string; password: string }, AuthToken>("/auth/register", { name, email, password }),
  },

  tests: {
    getAll: () => get<Test[]>("/tests"),
    getById: (testId: string) => get<Test>(`/tests/${testId}`),
    create: (request: CreateTestRequest) => post<CreateTestRequest, Test>("/tests", request),
    submit: (testId: string, request: SubmitTestRequest) =>
      post<SubmitTestRequest, TestSubmission>(`/tests/${testId}/submit`, request),
  },

  detector: {
    detectText: (text: string) =>
      post<{ text: string }, AiDetectionResult>("/detector", { text }),
  },
};
