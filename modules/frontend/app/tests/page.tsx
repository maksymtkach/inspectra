"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
import type { Test } from "@core/types";

export default function TestsPage() {
  const router = useRouter();
  const [tests, setTests] = useState<Test[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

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
          <Link
            key={test.id}
            href={`/tests/${test.id}`}
            className="bg-white border rounded-lg p-4 hover:border-black transition-colors"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold">{test.title}</h2>
                {test.description && (
                  <p className="text-sm text-gray-500 mt-1">{test.description}</p>
                )}
              </div>
              <span className="shrink-0 text-sm text-gray-400">
                {test.questions.length} question{test.questions.length !== 1 ? "s" : ""}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
