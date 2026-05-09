import { escapeHtml } from "../utils.js";

function renderAttachmentStatus(attachment) {
  return attachment.url ? "Збережено" : "Не збережено";
}

export function renderEvidenceUploader({ side, label, attachments }) {
  return `
    <section class="evidence-box">
      <div class="evidence-box__header">
        <div>
          <div class="panel-label">${escapeHtml(label)}</div>
          <div class="panel-note">Додай скріншоти або експортовані файли GPTZero.</div>
        </div>
        <label class="button secondary">
          Додати файли
          <input class="hidden" type="file" multiple data-file-side="${side}" />
        </label>
      </div>
      <div class="evidence-box__list">
        ${
          attachments.length === 0
            ? `<div class="empty-state">Файли-докази ще не додані.</div>`
            : attachments
                .map(
                  (attachment, index) => `
                    <div class="evidence-file">
                      <div class="evidence-file__meta">
                        <div class="evidence-file__name">${escapeHtml(attachment.fileName)}</div>
                        <div class="panel-note">${escapeHtml(attachment.mimeType)} · ${Math.round(attachment.sizeBytes / 1024)} KB · ${renderAttachmentStatus(attachment)}</div>
                      </div>
                      <button class="button ghost" data-remove-side="${side}" data-remove-index="${index}">Прибрати</button>
                    </div>
                    ${
                      attachment.mimeType.startsWith("image/")
                        ? `<img class="evidence-preview" src="${attachment.url || attachment.dataUrl}" alt="${escapeHtml(attachment.fileName)}" />`
                        : ""
                    }
                  `
                )
                .join("")
        }
      </div>
    </section>
  `;
}
