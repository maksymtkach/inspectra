"""
text_cleaning.py
Утиліти для строгого очищення технічних Unicode-артефактів у датасеті.
"""

from __future__ import annotations

import re
import unicodedata
from collections import Counter
from dataclasses import dataclass


_RE_HTML = re.compile(r"<[^>]+>")
_RE_URL = re.compile(r"https?://\S+|www\.\S+")
_RE_SPACE = re.compile(r"\s+")

QUOTE_TRANSLATION = str.maketrans({
    "“": '"',
    "”": '"',
    "„": '"',
    "«": '"',
    "»": '"',
    "‘": "'",
    "’": "'",
    "‚": "'",
    "‛": "'",
})
QUOTE_SOURCE_CHARS = tuple({
    "“",
    "”",
    "„",
    "«",
    "»",
    "‘",
    "’",
    "‚",
    "‛",
})

DASH_TRANSLATION = str.maketrans({
    "–": "-",
    "—": "-",
    "−": "-",
    "‑": "-",
    "‒": "-",
})
DASH_SOURCE_CHARS = tuple({
    "–",
    "—",
    "−",
    "‑",
    "‒",
})

SUSPICIOUS_CHARS = {
    "ZERO_WIDTH_SPACE": "\u200b",
    "ZERO_WIDTH_NON_JOINER": "\u200c",
    "ZERO_WIDTH_JOINER": "\u200d",
    "WORD_JOINER": "\u2060",
    "BOM": "\ufeff",
    "NBSP": "\u00a0",
    "NARROW_NBSP": "\u202f",
    "THIN_SPACE": "\u2009",
    "HAIR_SPACE": "\u200a",
    "SOFT_HYPHEN": "\u00ad",
    "LRM": "\u200e",
    "RLM": "\u200f",
    "LRE": "\u202a",
    "RLE": "\u202b",
    "PDF": "\u202c",
    "LRO": "\u202d",
    "RLO": "\u202e",
}

SPACE_LIKE_CHARS = {
    "\u00a0",
    "\u202f",
    "\u2009",
    "\u200a",
}


@dataclass(frozen=True)
class StrictUnicodeCleanResult:
    text: str
    changed: bool
    suspicious_counts_before: dict[str, int]
    suspicious_total_before: int
    format_chars_removed: int
    control_chars_removed: int
    space_chars_normalized: int
    quote_chars_normalized: int
    dash_chars_normalized: int


def count_suspicious_chars(text: str) -> dict[str, int]:
    text = text or ""
    return {
        name: text.count(char)
        for name, char in SUSPICIOUS_CHARS.items()
    }


def strict_unicode_cleanup(text: str) -> StrictUnicodeCleanResult:
    if not isinstance(text, str):
        text = ""

    suspicious_counts_before = count_suspicious_chars(text)
    suspicious_total_before = int(sum(suspicious_counts_before.values()))

    text = _RE_HTML.sub(" ", text)
    text = _RE_URL.sub(" ", text)

    quote_chars_normalized = sum(text.count(ch) for ch in QUOTE_SOURCE_CHARS)
    dash_chars_normalized = sum(text.count(ch) for ch in DASH_SOURCE_CHARS)

    text = unicodedata.normalize("NFKC", text)
    text = text.translate(QUOTE_TRANSLATION)
    text = text.translate(DASH_TRANSLATION)

    format_chars_removed = 0
    control_chars_removed = 0
    space_chars_normalized = 0
    out_chars: list[str] = []

    for ch in text:
        cat = unicodedata.category(ch)
        if ch in SPACE_LIKE_CHARS or ch.isspace():
            out_chars.append(" ")
            if ch != " ":
                space_chars_normalized += 1
            continue
        if cat == "Cf":
            format_chars_removed += 1
            continue
        if cat == "Cc":
            control_chars_removed += 1
            continue
        out_chars.append(ch)

    cleaned = _RE_SPACE.sub(" ", "".join(out_chars)).strip()
    changed = cleaned != text.strip()

    return StrictUnicodeCleanResult(
        text=cleaned,
        changed=changed,
        suspicious_counts_before=suspicious_counts_before,
        suspicious_total_before=suspicious_total_before,
        format_chars_removed=format_chars_removed,
        control_chars_removed=control_chars_removed,
        space_chars_normalized=space_chars_normalized,
        quote_chars_normalized=quote_chars_normalized,
        dash_chars_normalized=dash_chars_normalized,
    )


def summarize_suspicious_counter(counter: Counter) -> dict[str, int]:
    return {
        name: int(counter.get(name, 0))
        for name in SUSPICIOUS_CHARS
        if counter.get(name, 0)
    }
