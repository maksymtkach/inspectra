import {
  buildScoreRisk,
  detectorLabel,
  formatProbability,
} from "../utils.js";

export function renderDetectorScoreCard({
  expectedLabel,
  title,
  gptZeroProbability,
  detector,
}) {
  return `
    <section class="score-card">
      <div class="panel-label">${title}</div>
      <div class="score-card__metrics">
        <div>
          <div class="score-card__metric-label">GPTZero AI %</div>
          <div class="score-card__metric-value">${formatProbability(gptZeroProbability)}</div>
        </div>
        <div>
          <div class="score-card__metric-label">Власний detector</div>
          <div class="score-card__metric-value">${formatProbability(detector?.probability)}</div>
          <div class="panel-note">${detectorLabel(detector)}</div>
        </div>
      </div>
      <div class="panel-note">${buildScoreRisk(expectedLabel, gptZeroProbability, detector)}</div>
    </section>
  `;
}
