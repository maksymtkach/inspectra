import { escapeHtml } from "../utils.js";

export function renderRecordNavigator({ records, selectedRecordId, isOpen, flagFilter, flaggedCount }) {
  if (!isOpen) return "";

  const displayRecords = flagFilter
    ? records.filter((r) => r.qualityFlags?.length > 0)
    : records;

  return `
    <aside class="record-drawer">
      <div class="record-drawer__header">
        <div>
          <div class="panel-label">Записи</div>
          <div class="panel-note">Показано ${displayRecords.length} із ${records.length}</div>
        </div>
        <button class="button ${flagFilter ? "" : "secondary"} button--sm" id="toggle-flag-filter">
          ⚠ З прапорцями${flaggedCount > 0 ? ` (${flaggedCount})` : ""}
        </button>
      </div>
      <div class="record-drawer__list">
        ${displayRecords
          .map(
            (record) => `
              <button
                class="record-row ${record.id === selectedRecordId ? "record-row--active" : ""}"
                data-record-id="${record.id}"
              >
                <div class="record-row__main">
                  <div class="record-row__index">${record.index + 1}</div>
                  <div class="record-row__title">${escapeHtml(record.title)}</div>
                </div>
                <div class="record-row__status">
                  ${record.qualityFlags?.length > 0 ? `<span class="flag-dot" title="Quality issues: ${record.qualityFlags.join(", ")}">⚠</span>` : ""}
                  <span class="mini-pill ${record.status.humanCompleted ? "mini-pill--ok" : ""}">H</span>
                  <span class="mini-pill ${record.status.aiCompleted ? "mini-pill--ok" : ""}">A</span>
                </div>
              </button>
            `
          )
          .join("")}
        ${displayRecords.length === 0 ? `<div class="record-drawer__empty">У цьому датасеті немає позначених записів.</div>` : ""}
      </div>
    </aside>
  `;
}
