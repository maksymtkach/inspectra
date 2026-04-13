import type { Test, CreateTestRequest, TestSubmission, SubmitTestRequest, AuthToken, AiDetectionResult, User } from "@core/types";
import { getAuthToken } from "./auth-token";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3001";

async function request<TBody, TResponse>(
  method: "GET" | "POST",
  path: string,
  body?: TBody,
  withAuth = false
): Promise<TResponse> {
  const headers: Record<string, string> = {};

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (withAuth) {
    const token = getAuthToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${BACKEND_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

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
        "/auth/register",
        { name, email, password }
      ),

    login: (email: string, password: string) =>
      request<{ email: string; password: string }, AuthToken>(
        "POST",
        "/auth/login",
        { email, password }
      ),
  },

  tests: {
    getAll: () =>
      request<never, Test[]>("GET", "/tests", undefined, true),

    getById: (testId: string) =>
      request<never, Test>("GET", `/tests/${testId}`),

    create: (payload: CreateTestRequest) =>
      request<CreateTestRequest, Test>("POST", "/tests", payload, true),

    submit: (testId: string, payload: SubmitTestRequest) =>
      request<SubmitTestRequest, TestSubmission>("POST", `/tests/${testId}/submit`, payload, true),
  },

  detector: {
    detectText: (text: string) =>
      request<{ text: string }, AiDetectionResult>("POST", "/detector", { text }),
  },
};
