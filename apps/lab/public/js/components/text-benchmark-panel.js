import { renderDetectorScoreCard } from "./detector-score-card.js";
import { renderEvidenceUploader } from "./evidence-uploader.js";
import { renderRawJsonDisclosure } from "./raw-json-disclosure.js";
import {
  countCharacters,
  countWords,
  escapeHtml,
} from "../utils.js";

function renderHumanTextViewer(textValue, footerStart) {
  if (typeof footerStart === "number" && footerStart >= 0) {
    const cleanPart = textValue.slice(0, footerStart);
    const footerPart = textValue.slice(footerStart);
    return `
      <div class="text-viewer text-viewer--contaminated">
        <div class="text-viewer__clean">${escapeHtml(cleanPart)}</div>
        <div class="contamination-block">
          <div class="contamination-label">⚠ Виявлено артефакт сайту (footer/nav)</div>
          <div class="contamination-text">${escapeHtml(footerPart)}</div>
        </div>
      </div>
    `;
  }
  return `<div class="text-viewer">${escapeHtml(textValue)}</div>`;
}

export function renderTextBenchmarkPanel({
  kind,
  title,
  description,
  textValue,
  readOnly,
  metadata,
  gptZeroValue,
  detector,
  evidenceLabel,
  attachments,
  rawJsonId,
  rawJsonValue,
  rawJsonTitle,
  rawJsonPlaceholder,
  expectedLabel,
  targetWordCount,
  minimumWordCount,
  maximumWordCount,
  modelName,
  footerStart,
}) {
  const wordCount = countWords(textValue);
  const characterCount = countCharacters(textValue);

  return `
    <section class="text-panel">
      <div class="text-panel__header">
        <div>
          <div class="text-panel__title">${escapeHtml(title)}</div>
          <div class="panel-note">${escapeHtml(description)}</div>
        </div>
        ${
          modelName !== undefined
            ? `
              <label class="field-inline">
                <span>Модель</span>
                <input id="ai-model-name" class="text-input" value="${escapeHtml(modelName)}" placeholder="наприклад GPT-4.1 або Gemini 2.5 Pro" />
              </label>
            `
            : ""
        }
      </div>

      <div class="text-panel__meta">
        ${metadata.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}
        ${targetWordCount ? `<span>Ціль: ${targetWordCount} слів</span>` : ""}
      </div>

      ${
        kind === "human"
          ? renderHumanTextViewer(textValue, footerStart)
          : `<textarea id="ai-generated-text" class="text-input text-input--editor" placeholder="Встав сюди згенерований AI-текст.">${escapeHtml(textValue)}</textarea>`
      }

      <div class="text-panel__stats">
        <div>Слів: <strong id="${kind === "ai" ? "ai-word-count" : "human-word-count"}">${wordCount}</strong></div>
        <div>Символів: <strong>${characterCount}</strong></div>
        ${
          typeof minimumWordCount === "number" && typeof maximumWordCount === "number"
            ? `<div>Діапазон: <strong>${minimumWordCount}-${maximumWordCount}</strong></div>`
            : ""
        }
      </div>

      <div class="field-grid">
        <label class="field-block">
          <span>GPTZero AI %</span>
          <input
            id="${kind}-probability"
            class="text-input"
            type="number"
            min="0"
            max="100"
            step="0.1"
            value="${escapeHtml(gptZeroValue)}"
            placeholder="0-100"
          />
        </label>
        ${renderDetectorScoreCard({
          expectedLabel,
          title: "Оцінки detector",
          gptZeroProbability: gptZeroValue ? Number(gptZeroValue) : null,
          detector,
        })}
      </div>

      <div class="panel-stack">
        ${renderEvidenceUploader({
          side: `${kind}Attachments`,
          label: evidenceLabel,
          attachments,
        })}
        ${renderRawJsonDisclosure({
          id: rawJsonId,
          title: rawJsonTitle,
          value: rawJsonValue,
          placeholder: rawJsonPlaceholder,
        })}
      </div>
    </section>
  `;
}
