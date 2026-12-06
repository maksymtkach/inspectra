/**
 * Unit tests for MlServiceAdapter — the adapter that bridges the Express
 * backend with the Python inference service.
 *
 * We mock global fetch so no real HTTP connections are made.
 */
import { MlServiceAdapter } from "../src/services/ml-service-adapter";

const mockFetch = jest.fn();
(global as unknown as { fetch: typeof fetch }).fetch = mockFetch;

function makeMlResponse(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    final_score: 0.82,
    text_length: 200,
    word_count: 40,
    verdict: "AI",
    confidence: 0.87,
    warnings: [],
    models_conflict: false,
    text_quality: "normal",
    overall: { overall_ai_score: 0.82, overall_label: "ai", likely_family: "human_vs_gpt_generation" },
    ensemble: {
      overall_ai_score: 0.82,
      threshold: 0.65,
      sources: { roberta: 0.91, tfidf: 0.73, weights: { roberta: 0.5, tfidf: 0.5 } },
    },
    likely_family: "human_vs_gpt_generation",
    likely_family_label: "GPT (згенерований)",
    attribution: { toward_ai: [], toward_human: [] },
    chunk_analysis: {
      chunk_count: 1,
      chunk_scores: [0.82],
      chunk_max: 0.82,
      chunk_mean: 0.82,
      suspicious_chunks: [0],
    },
    explanation: {
      verdict_text: "Final verdict: AI.",
      family_text: "",
      signal_text: "",
      model_text: "",
      word_text: "Довжина тексту: 40 слів.",
      full_text: "Final verdict: AI.",
    },
    per_model: {},
    roberta: null,
    ...overrides,
  };
}

function mockOkResponse(body: Record<string, unknown>) {
  mockFetch.mockResolvedValueOnce({
    ok: true,
    json: async () => body,
  });
}

beforeAll(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterAll(() => {
  jest.restoreAllMocks();
});

beforeEach(() => {
  jest.resetAllMocks();
});

describe("MlServiceAdapter.detectText", () => {
  it("maps an AI verdict correctly", async () => {
    mockOkResponse(makeMlResponse({ verdict: "AI", final_score: 0.82 }));
    const adapter = new MlServiceAdapter();
    const result = await adapter.detectText("test text");

    expect(result.label).toBe("ai");
    expect(result.probability).toBe(0.82);
    expect(result.confidence).toBe(0.87);
  });

  it("maps a Human verdict correctly", async () => {
    mockOkResponse(
      makeMlResponse({
        verdict: "Human",
        final_score: 0.15,
        overall: { overall_ai_score: 0.15, overall_label: "human", likely_family: null },
      })
    );
    const adapter = new MlServiceAdapter();
    const result = await adapter.detectText("A human wrote this");
    expect(result.label).toBe("human");
  });

  it("maps a Human (style-biased) verdict to human", async () => {
    mockOkResponse(
      makeMlResponse({
        verdict: "Human (style-biased)",
        final_score: 0.20,
        overall: { overall_ai_score: 0.20, overall_label: "human", likely_family: null },
      })
    );
    const adapter = new MlServiceAdapter();
    const result = await adapter.detectText("stylistically AI-ish but human");
    expect(result.label).toBe("human");
  });

  it("maps an Uncertain verdict correctly", async () => {
    mockOkResponse(
      makeMlResponse({
        verdict: "Uncertain",
        final_score: 0.55,
        overall: { overall_ai_score: 0.55, overall_label: "ai", likely_family: null },
      })
    );
    const adapter = new MlServiceAdapter();
    const result = await adapter.detectText("ambiguous text");
    expect(result.label).toBe("uncertain");
  });

  it("returns the unavailable fallback when fetch rejects", async () => {
    mockFetch.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const adapter = new MlServiceAdapter();
    const result = await adapter.detectText("text");

    expect(result.probability).toBe(0);
    expect(result.label).toBe("human");
    expect(result.confidence).toBeNull();
    expect(result.explanation).toBeNull();
  });

  it("returns the unavailable fallback when the ML service returns non-2xx", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 503 });
    const adapter = new MlServiceAdapter();
    const result = await adapter.detectText("text");
    expect(result.probability).toBe(0);
    expect(result.label).toBe("human");
  });

  it("passes likelyFamily and attribution fields through", async () => {
    mockOkResponse(
      makeMlResponse({
        likely_family_label: "Gemini (згенерований)",
        attribution: {
          toward_ai: [["тому", 0.12]],
          toward_human: [["я", -0.08]],
        },
      })
    );
    const adapter = new MlServiceAdapter();
    const result = await adapter.detectText("some text");
    expect(result.likelyFamily).toBe("Gemini (згенерований)");
    expect(result.attribution).not.toBeNull();
  });

  it("falls back to ensemble score when final_score is missing", async () => {
    const body = makeMlResponse();
    delete (body as Record<string, unknown>)["final_score"];
    (body as Record<string, unknown>)["ensemble"] = {
      overall_ai_score: 0.75,
      sources: { roberta: null, tfidf: 0.75, weights: { roberta: 0, tfidf: 1.0 } },
    };
    mockOkResponse(body);
    const adapter = new MlServiceAdapter();
    const result = await adapter.detectText("text");
    expect(result.probability).toBeCloseTo(0.75);
  });

  it("sends POST request with correct content-type and body", async () => {
    mockOkResponse(makeMlResponse());
    const adapter = new MlServiceAdapter();
    await adapter.detectText("hello world");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/predict"),
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "Content-Type": "application/json" }),
        body: JSON.stringify({ text: "hello world" }),
      })
    );
  });
});
