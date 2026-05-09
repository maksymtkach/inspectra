export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function countWords(text) {
  return String(text ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function countCharacters(text) {
  return String(text ?? "").length;
}

export function formatProbability(value) {
  return value === null || value === undefined || Number.isNaN(Number(value))
    ? "—"
    : `${Number(value).toFixed(1)}%`;
}

export function detectorLabel(detector) {
  if (!detector) return "Немає результату";
  if (detector.label === "ai") return "AI";
  if (detector.label === "human") return "Людина";
  return "Невизначено";
}

export function normalizeProbabilityInput(value) {
  if (!String(value ?? "").trim()) return null;
  const numericValue = Number(value);
  return Number.isNaN(numericValue) ? null : numericValue;
}

export function formatTimestamp(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return "—";
  }
}

export function buildWordTargetStatus(actualWords, minimumWords, maximumWords) {
  if (actualWords < minimumWords) {
    return { label: "Too short", tone: "warning" };
  }
  if (actualWords > maximumWords) {
    return { label: "Too long", tone: "warning" };
  }
  return { label: "Within target", tone: "ok" };
}

export function buildScoreRisk(expectedLabel, probability, detector) {
  if (probability === null || probability === undefined) {
    return "Ще немає оцінки GPTZero";
  }

  const gptZeroRisk =
    expectedLabel === "human"
      ? probability >= 50
        ? "GPTZero має ризик false positive"
        : "GPTZero узгоджується з людською міткою"
      : probability < 50
        ? "GPTZero має ризик false negative"
        : "GPTZero узгоджується з AI-міткою";

  if (!detector) return gptZeroRisk;

  const detectorRisk =
    expectedLabel === "human"
      ? detector.label === "ai"
        ? "Власний detector має ризик false positive"
        : detector.label === "uncertain"
          ? "Власний detector невизначений на людському тексті"
          : "Власний detector узгоджується з людською міткою"
      : detector.label === "human"
        ? "Власний detector має ризик false negative"
        : detector.label === "uncertain"
          ? "Власний detector невизначений на AI-тексті"
          : "Власний detector узгоджується з AI-міткою";

  return `${gptZeroRisk}. ${detectorRisk}.`;
}

export function normalizeAttachments(attachments = []) {
  return attachments.map((attachment) => ({
    id: attachment.id,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    sizeBytes: attachment.sizeBytes,
    dataUrl: attachment.dataUrl || "",
    url: attachment.url || "",
  }));
}

export function buildExportFileName(recordIndex) {
  const timestamp = new Date().toISOString().replaceAll(":", "-");
  return `benchmark-record-${recordIndex + 1}-${timestamp}.json`;
}

export function downloadJsonFile(fileName, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export function compareSnapshots(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function buildChangedExcerpt(beforeText, afterText) {
  const before = String(beforeText || "");
  const after = String(afterText || "");

  if (before === after) {
    return {
      beforeFragment: "",
      afterFragment: "",
    };
  }

  let start = 0;
  const minLength = Math.min(before.length, after.length);
  while (start < minLength && before[start] === after[start]) {
    start += 1;
  }

  let beforeEnd = before.length - 1;
  let afterEnd = after.length - 1;
  while (beforeEnd >= start && afterEnd >= start && before[beforeEnd] === after[afterEnd]) {
    beforeEnd -= 1;
    afterEnd -= 1;
  }

  const beforeFragment = before.slice(start, beforeEnd + 1).trim();
  const afterFragment = after.slice(start, afterEnd + 1).trim();

  return {
    beforeFragment,
    afterFragment,
  };
}
