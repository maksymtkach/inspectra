"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
import type { Test } from "@core/types";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3001";

function getShareUrl(testId: string) {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/tests/${testId}`;
  }
  return `/tests/${testId}`;
}

export default function TestsPage() {
  const router = useRouter();
  const [tests, setTests] = useState<Test[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push("/auth/login");
      return;
    }

    ApiClient.tests
      .getAll()
      .then(setTests)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load tests"))
      .finally(() => setIsLoading(false));
  }, [router]);

  async function handleDelete(test: Test) {
    if (!confirm(`Delete "${test.title}"? This cannot be undone.`)) return;
    setDeletingId(test.id);
    try {
      await ApiClient.tests.delete(test.id);
      setTests((prev) => prev.filter((t) => t.id !== test.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete test");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCopyLink(testId: string) {
    const url = getShareUrl(testId);
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedId(testId);
    setTimeout(() => setCopiedId(null), 2000);
  }

  if (isLoading) {
    return <div className="p-8 text-gray-500">Loading tests...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">My Tests</h1>
        <Link
          href="/tests/create"
          className="px-4 py-2 bg-black text-white rounded text-sm font-medium"
        >
          Create Test
        </Link>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
          {error}
        </div>
      )}

      {tests.length === 0 && !error && (
        <div className="text-center py-16 text-gray-500">
          <p className="mb-4">No tests yet.</p>
          <Link href="/tests/create" className="underline">
            Create your first test
          </Link>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {tests.map((test) => (
          <div key={test.id} className="bg-white border rounded-lg p-4 hover:border-gray-300 transition-colors">
            <div className="flex items-start justify-between gap-4">
              <Link href={`/tests/${test.id}`} className="flex-1 min-w-0">
                <h2 className="font-semibold hover:underline">{test.title}</h2>
                {test.description && (
                  <p className="text-sm text-gray-500 mt-0.5 truncate">{test.description}</p>
                )}
                <div className="flex items-center gap-3 mt-2 flex-wrap">
                  <span className="text-xs text-gray-400">
                    {test.questions.length} question{test.questions.length !== 1 ? "s" : ""}
                  </span>
                  {test.submissionCount !== undefined && (
                    <span className="text-xs text-gray-400">
                      {test.submissionCount} submission{test.submissionCount !== 1 ? "s" : ""}
                    </span>
                  )}
                  {test.timeLimit && (
                    <span className="text-xs px-1.5 py-0.5 bg-gray-100 rounded text-gray-500">
                      {test.timeLimit} min
                    </span>
                  )}
                  {test.shuffleQuestions && (
                    <span className="text-xs px-1.5 py-0.5 bg-gray-100 rounded text-gray-500">
                      shuffled
                    </span>
                  )}
                </div>
              </Link>

              <div className="flex items-center gap-1 shrink-0">
                {(test.submissionCount ?? 0) > 0 && (
                  <Link
                    href={`/tests/${test.id}/results`}
                    className="px-3 py-1.5 text-xs border rounded hover:bg-gray-50 text-gray-600"
                  >
                    Results
                  </Link>
                )}
                <button
                  onClick={() => handleCopyLink(test.id)}
                  className="px-3 py-1.5 text-xs border rounded hover:bg-gray-50 text-gray-600"
                >
                  {copiedId === test.id ? "Copied!" : "Copy link"}
                </button>
                <button
                  onClick={() => handleDelete(test)}
                  disabled={deletingId === test.id}
                  className="px-3 py-1.5 text-xs border rounded hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-gray-400 disabled:opacity-50"
                >
                  {deletingId === test.id ? "..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
