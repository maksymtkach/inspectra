import { escapeHtml } from "../utils.js";

export function renderBenchmarkTopBar({
  datasetTitle,
  datasetFileName,
  currentTitle,
  currentIndex,
  totalRecords,
  saveStatusLabel,
  saveStatusTone,
  recordStatusLabel,
  canGoPrevious,
  canGoNext,
}) {
  return `
    <header class="top-bar">
      <div class="top-bar__identity">
        <div class="top-bar__eyebrow">${escapeHtml(datasetTitle)}</div>
        <div class="top-bar__title">${escapeHtml(currentTitle)}</div>
        <div class="top-bar__meta">${escapeHtml(datasetFileName || "")}${datasetFileName ? " · " : ""}${currentIndex + 1} / ${totalRecords} · ${escapeHtml(recordStatusLabel)}</div>
      </div>
      <div class="top-bar__status">
        <span class="status-pill status-pill--${saveStatusTone}">${escapeHtml(saveStatusLabel)}</span>
      </div>
      <div class="top-bar__nav">
        <button class="button secondary" id="previous-record" ${canGoPrevious ? "" : "disabled"}>Попередній</button>
        <button class="button secondary" id="next-record" ${canGoNext ? "" : "disabled"}>Наступний</button>
      </div>
    </header>
  `;
}
