"""
test_inference_api_pure.py
Tests for pure/deterministic functions in inference_api.py that require
NO real model loading (no joblib, no torch, no roberta).

All heavy I/O is stubbed in conftest.py.
"""
import math
import sys
import pytest

# Import the module under test (conftest.py stubs have already been applied)
import inference_api as api


# ─── _detect_text_quality ─────────────────────────────────────────────────────

class TestDetectTextQuality:
    def test_empty_text(self):
        result = api._detect_text_quality("")
        assert result["quality"] == "empty"
        assert result["broken_word_ratio"] == 0.0
        assert result["warning"] is None

    def test_normal_quality_text(self):
        text = "This is a normal sentence with reasonable word lengths."
        result = api._detect_text_quality(text)
        assert result["quality"] == "normal"
        assert result["warning"] is None

    def test_degraded_quality_when_many_short_tokens(self):
        # Create text where > 45% of words are ≤ 2 characters (PDF/OCR artefact pattern)
        # Use many 1-char tokens mixed with normal words
        tokens = ["a"] * 10 + ["normal"] * 5 + ["b"] * 10
        text = " ".join(tokens)
        result = api._detect_text_quality(text)
        assert result["quality"] == "degraded"
        assert result["warning"] is not None
        assert result["broken_word_ratio"] > api._BROKEN_WORD_RATIO

    def test_borderline_normal(self):
        # Exactly 0% short tokens
        text = "These words all have four or more characters here."
        result = api._detect_text_quality(text)
        assert result["quality"] == "normal"


# ─── _word_count ──────────────────────────────────────────────────────────────

class TestWordCount:
    def test_basic_sentence(self):
        assert api._word_count("hello world foo") == 3

    def test_empty_string(self):
        assert api._word_count("") == 0

    def test_extra_whitespace(self):
        # str.split() collapses all whitespace
        assert api._word_count("  hello   world  ") == 2


# ─── _calibrate_roberta_probability ──────────────────────────────────────────

class TestCalibrateRobertaProbability:
    def test_midpoint_stays_near_midpoint(self):
        calibrated = api._calibrate_roberta_probability(0.5)
        assert abs(calibrated - 0.5) < 0.01

    def test_high_probability_gets_compressed(self):
        # A very confident raw 0.99 should be pulled back below 0.95 clip
        calibrated = api._calibrate_roberta_probability(0.99)
        assert calibrated <= api._ROBERTA_CLIP_MAX
        assert calibrated > 0.5

    def test_low_probability_gets_compressed(self):
        calibrated = api._calibrate_roberta_probability(0.01)
        assert calibrated >= api._ROBERTA_CLIP_MIN
        assert calibrated < 0.5

    def test_output_bounded_between_clip_values(self):
        for p in [0.0, 0.01, 0.1, 0.5, 0.9, 0.99, 1.0]:
            result = api._calibrate_roberta_probability(p)
            assert api._ROBERTA_CLIP_MIN <= result <= api._ROBERTA_CLIP_MAX, (
                f"calibrated {p} → {result} out of clip range"
            )

    def test_monotonically_increasing(self):
        probs = [0.1, 0.3, 0.5, 0.7, 0.9]
        calibrated = [api._calibrate_roberta_probability(p) for p in probs]
        for a, b in zip(calibrated, calibrated[1:]):
            assert b >= a, f"Not monotonically increasing: {calibrated}"


# ─── _aggregate_global_score ──────────────────────────────────────────────────

class TestAggregateGlobalScore:
    def test_empty_chunks(self):
        result = api._aggregate_global_score([])
        assert result["score"] == 0.0
        assert result["mean"] == 0.0
        assert result["max"] == 0.0
        assert result["ai_ratio"] == 0.0

    def test_all_ai_chunks(self):
        scores = [0.9, 0.85, 0.95]
        result = api._aggregate_global_score(scores)
        assert result["ai_ratio"] == 1.0
        assert result["score"] > 0.5

    def test_all_human_chunks(self):
        scores = [0.1, 0.2, 0.15]
        result = api._aggregate_global_score(scores)
        assert result["ai_ratio"] == 0.0
        assert result["score"] < 0.5

    def test_mixed_chunks(self):
        scores = [0.8, 0.3, 0.7, 0.2]
        result = api._aggregate_global_score(scores)
        # 2/4 above 0.5 → ai_ratio = 0.5
        assert result["ai_ratio"] == 0.5
        assert math.isclose(result["mean"], sum(scores) / len(scores), rel_tol=1e-5)

    def test_score_formula(self):
        # score = 0.5 * mean + 0.3 * max + 0.2 * ai_ratio
        scores = [0.6, 0.8]
        result = api._aggregate_global_score(scores)
        expected = 0.5 * 0.7 + 0.3 * 0.8 + 0.2 * 1.0
        assert math.isclose(result["score"], expected, rel_tol=1e-4)


# ─── _stability_indicator ─────────────────────────────────────────────────────

class TestStabilityIndicator:
    def test_stable_low_variance_no_disagreement(self):
        assert api._stability_indicator(0.01, 0.0) == "stable"

    def test_unstable_high_variance(self):
        assert api._stability_indicator(api._HIGH_VARIANCE_THRESHOLD + 0.01, 0.0) == "unstable"

    def test_unstable_high_disagreement_ratio(self):
        assert api._stability_indicator(0.0, api._HIGH_DISAGREEMENT_RATIO) == "unstable"

    def test_moderate_low_variance_some_disagreement(self):
        result = api._stability_indicator(api._HIGH_VARIANCE_THRESHOLD / 3, 0.1)
        assert result == "moderate"


# ─── _detect_uniform_ai_pattern ──────────────────────────────────────────────

class TestDetectUniformAiPattern:
    def test_empty_returns_not_detected(self):
        result = api._detect_uniform_ai_pattern([])
        assert result["detected"] is False
        assert result["penalty"] == 0.0

    def test_uniformly_high_ai_scores_detected(self):
        # All scores above threshold with very low std
        scores = [0.92, 0.91, 0.93, 0.92]
        result = api._detect_uniform_ai_pattern(scores)
        assert result["detected"] is True
        assert result["penalty"] == api._UNIFORM_AI_PENALTY

    def test_high_but_variable_scores_not_detected(self):
        scores = [0.9, 0.5, 0.95, 0.3]
        result = api._detect_uniform_ai_pattern(scores)
        assert result["detected"] is False

    def test_uniformly_low_scores_not_detected(self):
        scores = [0.1, 0.11, 0.09, 0.10]
        result = api._detect_uniform_ai_pattern(scores)
        assert result["detected"] is False


# ─── _style_meta_analysis ────────────────────────────────────────────────────

class TestStyleMetaAnalysis:
    def test_clean_neutral_text(self):
        result = api._style_meta_analysis("The cat sat on the mat.")
        assert result["flags"]["formal_essay_structure"] is False
        assert result["flags"]["high_abstraction"] is False

    def test_formal_essay_structure_detected(self):
        # 2+ formal patterns triggers formal_essay_structure
        text = "По-перше, це важливо. По-друге, таким чином ми бачимо."
        result = api._style_meta_analysis(text)
        assert result["flags"]["formal_essay_structure"] is True

    def test_high_abstraction_detected(self):
        # 3+ abstract patterns
        text = "Суспільство та людство дбають про цінності та мораль та гармонію."
        result = api._style_meta_analysis(text)
        assert result["flags"]["high_abstraction"] is True

    def test_generalization_pattern_detected(self):
        text = "Кожна людина прагне до кращого."
        result = api._style_meta_analysis(text)
        assert result["flags"]["moral_or_generalization_patterns"] is True

    def test_no_false_positives_on_simple_text(self):
        text = "Today I went to the park with my dog."
        result = api._style_meta_analysis(text)
        assert not any(result["flags"].values())


# ─── _detect_human_signals ────────────────────────────────────────────────────

class TestDetectHumanSignals:
    def test_personal_perspective_detected(self):
        text = "I think this is great. I went there myself and I loved it."
        result = api._detect_human_signals(text)
        assert "personal_perspective" in result["strong_signals"]

    def test_narrative_progression_detected(self):
        text = "First I arrived. Then we ate. After that we walked. Later we went home."
        result = api._detect_human_signals(text)
        assert "narrative_progression" in result["strong_signals"]

    def test_abstract_ai_like_text_has_no_strong_signals(self):
        text = "Society values harmony. Development is important for all of humanity."
        result = api._detect_human_signals(text)
        # May have weak signals (named entities) but no strong human signals
        assert len(result["strong_signals"]) == 0

    def test_penalty_capped_at_max(self):
        # A text with many strong signals should not exceed the max penalty
        text = (
            "I personally believe that Олексій Петренко's research is fascinating. "
            "First he studied. Then I read about it. After that I met him. "
            "«This is a direct quote from the source», he said. "
            "I have visited Київ, Харків, і Львів many times. My experience was unique."
        )
        result = api._detect_human_signals(text)
        assert result["penalty"] <= api._MAX_HUMAN_SIGNAL_PENALTY


# ─── _split_sentences / _chunk_text ──────────────────────────────────────────

class TestChunking:
    def test_empty_text_produces_no_chunks(self):
        assert api._chunk_text("") == []

    def test_single_short_sentence_is_one_chunk(self):
        text = "This is a short sentence."
        chunks = api._chunk_text(text)
        assert len(chunks) >= 1
        assert text.strip() in " ".join(chunks)

    def test_long_text_is_chunked_by_word_count(self):
        # Build a text clearly over _TARGET_CHUNK_MAX_WORDS (180 words)
        sentence = "This is a sentence with eight words here. "
        text = sentence * 40  # ~320 words
        chunks = api._chunk_text(text)
        assert len(chunks) > 1
        for chunk in chunks:
            word_count = api._word_count(chunk)
            # Each chunk should respect the configured maximum
            assert word_count <= api._TARGET_CHUNK_MAX_WORDS + 50, (
                f"Chunk too large: {word_count} words"
            )

    def test_short_chunks_are_merged(self):
        # If all sentences are very short, they should be merged
        text = "Hi. OK. Yes. No. " * 10
        chunks = api._chunk_text(text)
        if chunks:
            for chunk in chunks[:-1]:  # last chunk can be small
                assert api._word_count(chunk) >= api._MIN_CHUNK_WORDS or len(chunks) == 1

    def test_total_words_preserved_after_chunking(self):
        sentence = "The quick brown fox jumps over the lazy dog. "
        text = (sentence * 30).strip()
        chunks = api._chunk_text(text)
        total_chunked_words = sum(api._word_count(c) for c in chunks)
        original_words = api._word_count(api._normalize_for_chunking(text))
        # Word counts should be similar (chunking doesn't add/remove significant words)
        assert abs(total_chunked_words - original_words) <= 10


# ─── _dynamic_threshold ──────────────────────────────────────────────────────

class TestDynamicThreshold:
    def test_long_text_threshold_higher(self):
        threshold_long = api._dynamic_threshold(600, 0.0)
        threshold_short = api._dynamic_threshold(100, 0.0)
        assert threshold_long >= threshold_short

    def test_threshold_is_valid_probability(self):
        for wc in [50, 200, 500, 1000]:
            t = api._dynamic_threshold(wc, 0.0)
            assert 0.0 < t < 1.0


# ─── _detect_generic_text_pattern ────────────────────────────────────────────

class TestDetectGenericTextPattern:
    def test_highly_abstract_text_triggers_boost(self):
        style = {
            "flags": {
                "high_abstraction": True,
                "moral_or_generalization_patterns": True,
                "formal_essay_structure": True,
            },
            "notes": ["Generic."],
        }
        human_signals = {"strong_signals": [], "weak_signals": []}
        result = api._detect_generic_text_pattern("text", style, human_signals)
        assert result["detected"] is True
        assert result["boost"] > 0

    def test_specific_concrete_text_no_boost(self):
        style = {
            "flags": {
                "high_abstraction": False,
                "moral_or_generalization_patterns": False,
                "formal_essay_structure": False,
            },
            "notes": [],
        }
        human_signals = {"strong_signals": ["personal_perspective", "narrative_progression"], "weak_signals": []}
        result = api._detect_generic_text_pattern("text", style, human_signals)
        assert result["detected"] is False
        assert result["boost"] == 0.0
