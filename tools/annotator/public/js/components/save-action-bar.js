import { escapeHtml } from "../utils.js";

export function renderSaveActionBar({
  saveStatusLabel,
  saveStatusTone,
  recordStatusLabel,
  validationIssues,
  isSaving,
  canGoPrevious,
  canGoNext,
}) {
  return `
    <footer class="action-bar">
      <div class="action-bar__status">
        <span class="status-pill status-pill--${saveStatusTone}">${escapeHtml(saveStatusLabel)}</span>
        <span class="panel-note">${escapeHtml(recordStatusLabel)}</span>
      </div>
      <div class="action-bar__warnings">
        ${
          validationIssues.length > 0
            ? validationIssues
                .map((issue) => `<div class="warning-chip">${escapeHtml(issue)}</div>`)
                .join("")
            : `<div class="panel-note">Проблем валідації немає.</div>`
        }
      </div>
      <div class="action-bar__actions">
        <button class="button secondary" id="previous-record-bottom" ${canGoPrevious ? "" : "disabled"}>Попередній</button>
        <button class="button secondary" id="next-record-bottom" ${canGoNext ? "" : "disabled"}>Наступний</button>
        <button class="button secondary" id="export-record">Експорт запису</button>
        <button class="button" id="save-record" ${isSaving ? "disabled" : ""}>${isSaving ? "Збереження..." : "Зберегти запис"}</button>
      </div>
    </footer>
  `;
}
