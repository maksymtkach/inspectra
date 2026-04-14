"use client";

import { useState, type FormEvent } from "react";
import { ApiClient } from "@/lib/api-client";
import type { AiDetectionResult } from "@core/types";

export default function DetectorPage() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<AiDetectionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleDetect(event: FormEvent) {
    event.preventDefault();
    setError("");
    setResult(null);
    setIsLoading(true);

    try {
      const detection = await ApiClient.detector.detectText(text);
      setResult(detection);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Detection failed");
    } finally {
      setIsLoading(false);
    }
  }

  const probabilityPercent = result ? Math.round(result.probability * 100) : 0;

  return (
    <div className="max-w-2xl mx-auto p-8">
      <h1 className="text-2xl font-bold mb-1">AI Detector</h1>
      <p className="text-gray-500 mb-6">Paste any text to check if it was written by AI</p>

      <form onSubmit={handleDetect} className="flex flex-col gap-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-black"
          rows={8}
          placeholder="Paste text here..."
          required
        />
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-400">{text.length} chars</span>
          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-2 bg-black text-white rounded font-medium disabled:opacity-50"
          >
            {isLoading ? "Analyzing..." : "Analyze"}
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-6 bg-white border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="font-semibold text-lg capitalize">{result.label} written</span>
            <span
              className={`px-3 py-1 rounded-full text-sm font-medium ${
                result.label === "ai"
                  ? "bg-red-100 text-red-700"
                  : "bg-green-100 text-green-700"
              }`}
            >
              {probabilityPercent}% AI
            </span>
          </div>

          <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
            <div
              className={`h-3 rounded-full transition-all duration-500 ${
                probabilityPercent > 70
                  ? "bg-red-500"
                  : probabilityPercent > 40
                  ? "bg-yellow-500"
                  : "bg-green-500"
              }`}
              style={{ width: `${probabilityPercent}%` }}
            />
          </div>

          <p className="mt-3 text-sm text-gray-500">
            {probabilityPercent > 70
              ? "This text is very likely AI-generated."
              : probabilityPercent > 40
              ? "This text may contain AI-generated content."
              : "This text appears to be human-written."}
          </p>
        </div>
      )}
    </div>
  );
}
