export function renderProgressSummary(metrics) {
  return `
    <section class="progress-panel">
      <div class="progress-panel__group">
        <div class="panel-label">Прогрес</div>
        <div class="progress-panel__value">${metrics.fullyCompletedRecords}/${metrics.totalRecords}</div>
        <div class="panel-note">Завершені пари</div>
      </div>
      <div class="progress-panel__group">
        <div class="panel-label">Людські</div>
        <div class="compact-list">
          <div>Перевірено: ${metrics.human.evaluatedCount}</div>
          <div>GPTZero FP: ${metrics.human.gptZeroWrongCount}</div>
          <div>Detector FP: ${metrics.human.detectorWrongCount}</div>
          <div>Detector невизначено: ${metrics.human.detectorUncertainCount}</div>
        </div>
      </div>
      <div class="progress-panel__group">
        <div class="panel-label">AI</div>
        <div class="compact-list">
          <div>Готово: ${metrics.ai.completedCount}</div>
          <div>GPTZero FN: ${metrics.ai.gptZeroWrongCount}</div>
          <div>Detector FN: ${metrics.ai.detectorWrongCount}</div>
          <div>Detector невизначено: ${metrics.ai.detectorUncertainCount}</div>
        </div>
      </div>
    </section>
  `;
}
