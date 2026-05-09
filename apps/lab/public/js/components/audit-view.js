import { buildChangedExcerpt, escapeHtml } from "../utils.js";

function buildRuleOptions(entries) {
  const rules = new Set();
  for (const entry of entries) {
    for (const rule of entry.rules || []) rules.add(rule);
  }
  return [...rules].sort();
}

export function renderAuditView({
  audit,
  audits,
  filteredEntries,
  selectedEntryId,
  searchTerm,
  selectedRule,
}) {
  const entries = filteredEntries || [];
  const selectedEntry =
    entries.find((entry) => String(entry.id) === String(selectedEntryId)) || entries[0] || null;
  const ruleOptions = buildRuleOptions(audit?.entries || []);
  const excerpts = selectedEntry
    ? buildChangedExcerpt(selectedEntry.before_text, selectedEntry.after_text)
    : { beforeFragment: "", afterFragment: "" };

  return `
    <section class="results-view">
      <div class="results-view__header audit-header">
        <div>
          <div class="panel-label">Перевірка очистки</div>
          <div class="results-view__title">${escapeHtml(audit?.input_path || "Оберіть audit report")}</div>
        </div>
        <label class="field-inline field-inline--wide">
          <span>Звіт очистки</span>
          <select id="audit-select" class="text-input">
            ${audits
              .map(
                (report) => `
                <option value="${escapeHtml(report.id)}" ${report.id === audit?.id ? "selected" : ""}>
                    ${escapeHtml(report.fileName)} (${report.changedRecords})
                </option>
              `
              )
              .join("")}
          </select>
        </label>
      </div>

      ${
        audit
          ? `
            <div class="audit-summary-grid">
              <div class="metric-card">
                <div class="metric-card__label">Змінені записи</div>
                <div class="metric-card__value">${audit.changed_records}</div>
              </div>
              <div class="metric-card">
                <div class="metric-card__label">Вхідний файл</div>
                <div class="metric-card__small">${escapeHtml(audit.input_path)}</div>
              </div>
              <div class="metric-card">
                <div class="metric-card__label">Очищений файл</div>
                <div class="metric-card__small">${escapeHtml(audit.output_path)}</div>
              </div>
            </div>

            <div class="audit-controls">
              <label class="field-inline field-inline--wide">
                <span>Пошук по змінених записах</span>
                <input id="audit-search" class="text-input" value="${escapeHtml(searchTerm || "")}" placeholder="Пошук за title або id" />
              </label>
              <label class="field-inline">
                <span>Правило</span>
                <select id="audit-rule-filter" class="text-input">
                  <option value="">Усі правила</option>
                  ${ruleOptions
                    .map(
                      (rule) => `
                        <option value="${escapeHtml(rule)}" ${rule === selectedRule ? "selected" : ""}>${escapeHtml(rule)}</option>
                      `
                    )
                    .join("")}
                </select>
              </label>
              <div class="audit-controls__count">${entries.length} із ${audit.entries.length} змінених записів</div>
            </div>

            <div class="audit-workspace">
              <aside class="audit-browser">
                <div class="audit-browser__list">
                  ${entries
                    .map(
                      (entry, index) => `
                        <button
                          class="audit-record-item ${selectedEntry && String(selectedEntry.id) === String(entry.id) ? "audit-record-item--active" : ""}"
                          data-audit-entry-id="${escapeHtml(entry.id || "")}"
                        >
                          <div class="audit-record-item__index">${index + 1}</div>
                            <div class="audit-record-item__content">
                              <div class="audit-record-item__title">${escapeHtml(entry.title || entry.id || "Untitled")}</div>
                              <div class="audit-record-item__meta">${escapeHtml(entry.section || "—")} · ${escapeHtml((entry.rules || []).join(", "))}</div>
                          </div>
                        </button>
                      `
                    )
                    .join("")}
                </div>
              </aside>

              <div class="audit-compare">
                ${
                  selectedEntry
                    ? `
                      <div class="audit-diff">
                        <div class="audit-diff__meta">
                          <div><strong>${escapeHtml(selectedEntry.title || selectedEntry.id || "Changed record")}</strong></div>
                          <div>${escapeHtml(selectedEntry.id || "—")} · ${escapeHtml(selectedEntry.section || "—")} · ${escapeHtml((selectedEntry.rules || []).join(", "))}</div>
                        </div>
                        <div class="audit-change-strip">
                          <section class="audit-fragment-card">
                            <div class="panel-label">Видалений фрагмент</div>
                            <div class="audit-fragment audit-fragment--removed">${escapeHtml(excerpts.beforeFragment || "Немає")}</div>
                          </section>
                          <section class="audit-fragment-card">
                            <div class="panel-label">Новий фрагмент</div>
                            <div class="audit-fragment audit-fragment--added">${escapeHtml(excerpts.afterFragment || "Немає")}</div>
                          </section>
                        </div>
                        <div class="audit-diff__columns">
                          <section class="text-panel">
                            <div class="text-panel__header">
                              <div class="text-panel__title">До</div>
                            </div>
                            <div class="text-viewer text-viewer--audit">${escapeHtml(selectedEntry.before_text || "")}</div>
                          </section>
                          <section class="text-panel">
                            <div class="text-panel__header">
                              <div class="text-panel__title">Після</div>
                            </div>
                            <div class="text-viewer text-viewer--audit">${escapeHtml(selectedEntry.after_text || "")}</div>
                          </section>
                        </div>
                      </div>
                    `
                    : `<div class="loading-card">Немає змінених записів для поточного фільтра.</div>`
                }
              </div>
            </div>
          `
          : `<div class="loading-card">Звіт очистки не завантажено.</div>`
      }
    </section>
  `;
}
