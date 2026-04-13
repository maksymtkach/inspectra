"use client";

import { useState } from "react";
import type { AiDetectionResult } from "@core/types";

export default function DetectorPage() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<AiDetectionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleDetect(event: React.FormEvent) {
    event.preventDefault();
    setIsLoading(true);
    // TODO: call POST /detector via API client
    setIsLoading(false);
  }

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-bold mb-2">AI Detector</h1>
      <p className="text-gray-500 mb-6">Paste text to check if it was written by AI</p>
      <form onSubmit={handleDetect} className="flex flex-col gap-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full border rounded px-3 py-2"
          rows={8}
          placeholder="Paste text here..."
          required
        />
        <button
          type="submit"
          disabled={isLoading}
          className="px-4 py-2 bg-black text-white rounded disabled:opacity-50"
        >
          {isLoading ? "Analyzing..." : "Analyze"}
        </button>
      </form>
      {result && (
        <div className="mt-6 p-4 border rounded">
          <p className="font-semibold">
            Result: <span className="capitalize">{result.label}</span>
          </p>
          <p className="text-gray-600">
            AI Probability: {(result.probability * 100).toFixed(1)}%
          </p>
        </div>
      )}
    </div>
  );
}
