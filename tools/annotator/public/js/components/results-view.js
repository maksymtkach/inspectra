import { escapeHtml, formatTimestamp } from "../utils.js";

export function renderResultsView(dataset) {
  return `
    <section class="results-view">
      <div class="results-view__header">
        <div>
          <div class="panel-label">Результати</div>
          <div class="results-view__title">Завершені та поточні benchmark-записи</div>
        </div>
      </div>
      <div class="results-table-wrap">
        <table class="results-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Назва</th>
              <th>⚠</th>
              <th>Human</th>
              <th>AI</th>
              <th>GPTZero Human</th>
              <th>GPTZero AI</th>
              <th>Слів AI</th>
              <th>Оновлено</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${dataset.records
              .map((record) => {
                const full = dataset.allRecords?.[record.id];
                return `
                  <tr>
                    <td>${record.index + 1}</td>
                    <td>${escapeHtml(record.title)}</td>
                    <td>${record.qualityFlags?.length > 0 ? `<span class="flag-dot" title="${record.qualityFlags.join(", ")}">⚠</span>` : ""}</td>
                    <td>${record.status.humanCompleted ? "Готово" : "Ні"}</td>
                    <td>${record.status.aiCompleted ? "Готово" : "Ні"}</td>
                    <td>${full?.human?.gptZeroAiProbability ?? "—"}</td>
                    <td>${full?.ai?.gptZeroAiProbability ?? "—"}</td>
                    <td>${full?.ai?.generatedWordCount ?? 0}</td>
                    <td>${formatTimestamp(full?.updatedAt)}</td>
                    <td><button class="button secondary" data-open-record="${record.id}">Відкрити</button></td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}
