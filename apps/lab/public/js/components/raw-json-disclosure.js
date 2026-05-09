import { escapeHtml } from "../utils.js";

export function renderRawJsonDisclosure({ id, title, value, placeholder }) {
  return `
    <details class="json-disclosure" ${value ? "" : ""}>
      <summary>${escapeHtml(title)}</summary>
      <textarea
        id="${id}"
        class="text-input text-input--json"
        placeholder="${escapeHtml(placeholder)}"
      >${escapeHtml(value)}</textarea>
    </details>
  `;
}
