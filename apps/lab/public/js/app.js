import {
  fetchCleaningAudit,
  fetchCleaningAudits,
  fetchDataset,
  saveRecord,
} from "./api.js";
import {
  buildExportFileName,
  compareSnapshots,
  countWords,
  downloadJsonFile,
  escapeHtml,
} from "./utils.js";
import {
  buildExportPayload,
  buildFormSnapshot,
  buildSavePayload,
  buildValidation,
  createFormFromRecord,
} from "./state.js";
import { renderBenchmarkTopBar } from "./components/top-bar.js";
import { renderProgressSummary } from "./components/progress-summary.js";
import { renderRecordNavigator } from "./components/record-drawer.js";
import { renderTextBenchmarkPanel } from "./components/text-benchmark-panel.js";
import { renderSaveActionBar } from "./components/save-action-bar.js";
import { renderResultsView } from "./components/results-view.js";
import { renderAuditView } from "./components/audit-view.js";

const appState = {
  dataset: null,
  form: null,
  baselineSnapshot: null,
  currentView: "editor",
  currentDatasetId: null,
  currentRecordId: null,
  sidebarOpen: false,
  flagFilter: false,
  auditCatalog: [],
  currentAudit: null,
  selectedAuditEntryId: "",
  auditSearchTerm: "",
  auditSelectedRule: "",
  saveState: "idle",
  saveError: "",
  lastSavedAt: "",
  flashMessage: "",
};

function getSelectedRecord() {
  return appState.dataset?.selectedRecord ?? null;
}

function getValidation() {
  return buildValidation(appState.form);
}

function isDirty() {
  if (!appState.form || !appState.baselineSnapshot) return false;
  return !compareSnapshots(buildFormSnapshot(appState.form), appState.baselineSnapshot);
}

function getSaveStatus() {
  const validation = getValidation();

  if (appState.saveState === "saving") {
    return { label: "Збереження…", tone: "saving" };
  }
  if (appState.saveState === "error") {
    return { label: "Помилка збереження", tone: "error" };
  }
  if (isDirty()) {
    return { label: "Є незбережені зміни", tone: "warning" };
  }
  if (appState.lastSavedAt) {
    return { label: "Збережено", tone: "saved" };
  }
  if (!validation.isComplete) {
    return { label: "Не всі поля заповнені", tone: "warning" };
  }
  return { label: "Готово до роботи", tone: "neutral" };
}

function getRecordCompletionStatus() {
  const validation = getValidation();
  return validation.isComplete ? "Запис повний" : "Запис неповний";
}

async function loadRecord(datasetId, recordId) {
  const dataset = await fetchDataset(datasetId, recordId);
  appState.dataset = dataset;
  appState.currentDatasetId = dataset.datasetId;
  appState.currentRecordId = dataset.selectedRecord.record.id;
  appState.form = createFormFromRecord(dataset.selectedRecord);
  appState.baselineSnapshot = buildFormSnapshot(appState.form);
  appState.lastSavedAt = dataset.allRecords?.[appState.currentRecordId]?.updatedAt || "";
  appState.saveState = "idle";
  appState.saveError = "";
}

function findFlaggedNeighbor(direction) {
  const records = appState.dataset?.records ?? [];
  const current = getSelectedRecord()?.record?.index ?? -1;
  if (direction > 0) {
    for (let i = current + 1; i < records.length; i++) {
      if (records[i].qualityFlags?.length > 0) return records[i].id;
    }
  } else {
    for (let i = current - 1; i >= 0; i--) {
      if (records[i].qualityFlags?.length > 0) return records[i].id;
    }
  }
  return null;
}

function buildRecordMetadata(selectedRecord) {
  return [
    `${selectedRecord.record.wordCount} слів`,
    `${selectedRecord.record.charCount} символів`,
    selectedRecord.record.domain || "Без domain tag",
  ];
}

function renderEditorView() {
  const selectedRecord = getSelectedRecord();
  const validation = getValidation();
  const saveStatus = getSaveStatus();
  const records = appState.dataset.records;
  const currentIndex = selectedRecord.record.index;
  const previousRecordId = currentIndex > 0 ? records[currentIndex - 1].id : null;
  const nextRecordId =
    currentIndex < records.length - 1 ? records[currentIndex + 1].id : null;

  return `
    ${renderBenchmarkTopBar({
      datasetTitle: appState.dataset.title,
      datasetFileName: appState.dataset.datasetFileName,
      currentTitle: selectedRecord.record.title,
      currentIndex,
      totalRecords: appState.dataset.totalRecords,
      saveStatusLabel: saveStatus.label,
      saveStatusTone: saveStatus.tone,
      recordStatusLabel: getRecordCompletionStatus(),
      canGoPrevious: Boolean(previousRecordId),
      canGoNext: Boolean(nextRecordId),
    })}

    ${
      appState.flashMessage
        ? `<div class="inline-notice">${escapeHtml(appState.flashMessage)}</div>`
        : ""
    }

    <section class="top-controls">
      <label class="field-inline field-inline--wide">
        <span>Датасет</span>
        <select id="dataset-select" class="text-input">
          ${appState.dataset.datasetCatalog
            .map(
              (datasetOption) => `
                <option value="${escapeHtml(datasetOption.id)}" ${datasetOption.id === appState.dataset.datasetId ? "selected" : ""}>
                  ${escapeHtml(datasetOption.fileName)} (${datasetOption.totalRecords})
                </option>
              `
            )
            .join("")}
        </select>
      </label>
      <label class="field-inline">
        <span>Запис</span>
        <input id="record-index-input" class="text-input" type="number" min="1" max="${records.length}" value="${currentIndex + 1}" />
      </label>
      <div class="top-controls__actions">
        <button class="button secondary" id="toggle-record-drawer">${appState.sidebarOpen ? "Сховати список" : "Відкрити список"}</button>
        ${(() => {
          const flaggedCount = records.filter((r) => r.qualityFlags?.length > 0).length;
          if (flaggedCount === 0) return "";
          const ci = currentIndex;
          const hasPrev = records.slice(0, ci).some((r) => r.qualityFlags?.length > 0);
          const hasNext = records.slice(ci + 1).some((r) => r.qualityFlags?.length > 0);
          return `
            <button class="button secondary" id="prev-flagged" ${hasPrev ? "" : "disabled"}>⚠ Назад</button>
            <button class="button secondary" id="next-flagged" ${hasNext ? "" : "disabled"}>⚠ Далі</button>
          `;
        })()}
        <button class="button secondary" id="open-results">Результати</button>
        <button class="button secondary" id="open-audit">Перевірка очистки</button>
      </div>
    </section>

    ${renderRecordNavigator({
      records,
      selectedRecordId: selectedRecord.record.id,
      isOpen: appState.sidebarOpen,
      flagFilter: appState.flagFilter,
      flaggedCount: records.filter((r) => r.qualityFlags?.length > 0).length,
    })}

    <section class="layout-grid">
      <aside class="layout-grid__sidebar">
        ${renderProgressSummary(appState.dataset.metrics)}
        <section class="sidebar-card">
          <div class="panel-label">Активний датасет</div>
          <div class="panel-note">${escapeHtml(appState.dataset.datasetFileName)}</div>
          <div class="panel-note">${escapeHtml(appState.dataset.datasetPath)}</div>
        </section>
      </aside>

      <main class="layout-grid__main">
        <section class="panel-grid">
          ${renderTextBenchmarkPanel({
            kind: "human",
            title: "Людський текст",
            description: "Еталонний текст із людського корпусу.",
            textValue: selectedRecord.record.text,
            readOnly: true,
            metadata: buildRecordMetadata(selectedRecord),
            gptZeroValue: appState.form.humanProbability,
            detector: selectedRecord.humanEvaluation.detector,
            evidenceLabel: "GPTZero evidence for human text",
            attachments: appState.form.humanAttachments,
            rawJsonId: "human-detector-json",
            rawJsonValue: appState.form.humanDetectorJson,
            rawJsonTitle: "Сирий detector response",
            rawJsonPlaceholder: "Встав сирий detector JSON для людського тексту.",
            expectedLabel: "human",
            footerStart: selectedRecord.record.footerStart,
          })}

          ${renderTextBenchmarkPanel({
            kind: "ai",
            title: "AI-версія",
            description: "Згенерований текст і порівняння GPTZero з власним detector.",
            textValue: appState.form.aiGeneratedText,
            readOnly: false,
            metadata: [
              appState.form.aiModelName ? `Модель: ${appState.form.aiModelName}` : "Модель не вказана",
            ],
            gptZeroValue: appState.form.aiProbability,
            detector: selectedRecord.aiEvaluation.detector,
            evidenceLabel: "GPTZero evidence for AI text",
            attachments: appState.form.aiAttachments,
            rawJsonId: "ai-detector-json",
            rawJsonValue: appState.form.aiDetectorJson,
            rawJsonTitle: "Сирий detector response",
            rawJsonPlaceholder: "Встав сирий detector JSON для AI-тексту.",
            expectedLabel: "ai",
            targetWordCount: selectedRecord.promptDetails.targetWordCount,
            minimumWordCount: selectedRecord.promptDetails.minimumWordCount,
            maximumWordCount: selectedRecord.promptDetails.maximumWordCount,
            modelName: appState.form.aiModelName,
          })}
        </section>
      </main>
    </section>

    ${renderSaveActionBar({
      saveStatusLabel: saveStatus.label,
      saveStatusTone: saveStatus.tone,
      recordStatusLabel: getRecordCompletionStatus(),
      validationIssues: validation.issues,
      isSaving: appState.saveState === "saving",
      canGoPrevious: Boolean(previousRecordId),
      canGoNext: Boolean(nextRecordId),
    })}
  `;
}

function renderResultsMode() {
  const saveStatus = getSaveStatus();
  return `
    ${renderBenchmarkTopBar({
      datasetTitle: appState.dataset.title,
      datasetFileName: appState.dataset.datasetFileName,
      currentTitle: "Огляд результатів",
      currentIndex: appState.dataset.selectedRecord.record.index,
      totalRecords: appState.dataset.totalRecords,
      saveStatusLabel: saveStatus.label,
      saveStatusTone: saveStatus.tone,
      recordStatusLabel: "Режим результатів",
      canGoPrevious: false,
      canGoNext: false,
    })}
    ${
      appState.flashMessage
        ? `<div class="inline-notice">${escapeHtml(appState.flashMessage)}</div>`
        : ""
    }
    <section class="layout-grid layout-grid--results">
      <aside class="layout-grid__sidebar">
        ${renderProgressSummary(appState.dataset.metrics)}
        <section class="sidebar-card">
          <div class="panel-label">Результати</div>
          <div class="panel-note">${escapeHtml(appState.dataset.datasetFileName)}</div>
          <div class="panel-note">Відкрий будь-який завершений або поточний запис.</div>
          <button class="button secondary" id="back-to-editor">Повернутися до запису</button>
        </section>
      </aside>
      <main class="layout-grid__main">
        ${renderResultsView(appState.dataset)}
      </main>
    </section>
  `;
}

function renderAuditMode() {
  const saveStatus = getSaveStatus();
  const filteredEntries = getFilteredAuditEntries();
  return `
    ${renderBenchmarkTopBar({
      datasetTitle: appState.dataset.title,
      datasetFileName: appState.dataset.datasetFileName,
      currentTitle: "Перевірка очистки",
      currentIndex: appState.dataset.selectedRecord.record.index,
      totalRecords: appState.dataset.totalRecords,
      saveStatusLabel: saveStatus.label,
      saveStatusTone: saveStatus.tone,
      recordStatusLabel: "Режим перевірки",
      canGoPrevious: false,
      canGoNext: false,
    })}
    ${
      appState.flashMessage
        ? `<div class="inline-notice">${escapeHtml(appState.flashMessage)}</div>`
        : ""
    }
    <section class="layout-grid layout-grid--results">
      <aside class="layout-grid__sidebar">
        ${renderProgressSummary(appState.dataset.metrics)}
        <section class="sidebar-card">
          <div class="panel-label">Інструменти перевірки</div>
          <div class="panel-note">Переглядай повний текст до і після для кожного зміненого запису.</div>
          <button class="button secondary" id="back-to-editor">Повернутися до запису</button>
        </section>
      </aside>
      <main class="layout-grid__main">
        ${renderAuditView({
          audit: appState.currentAudit,
          audits: appState.auditCatalog,
          filteredEntries,
          selectedEntryId: appState.selectedAuditEntryId,
          searchTerm: appState.auditSearchTerm,
          selectedRule: appState.auditSelectedRule,
        })}
      </main>
    </section>
  `;
}

function bindSharedHandlers() {
  const selectedRecord = getSelectedRecord();

  document.getElementById("previous-record")?.addEventListener("click", () => {
    navigateRelative(-1);
  });
  document.getElementById("next-record")?.addEventListener("click", () => {
    navigateRelative(1);
  });

  document.getElementById("copy-title")?.addEventListener("click", async () => {
    await navigator.clipboard.writeText(selectedRecord.record.title);
    appState.flashMessage = "Заголовок скопійовано.";
    renderApp();
  });

  document.getElementById("copy-human-text")?.addEventListener("click", async () => {
    await navigator.clipboard.writeText(selectedRecord.record.text);
    appState.flashMessage = "Людський текст скопійовано.";
    renderApp();
  });

  document.getElementById("copy-prompt")?.addEventListener("click", async () => {
    await navigator.clipboard.writeText(selectedRecord.promptDetails.prompt);
    appState.flashMessage = "Промпт скопійовано.";
    renderApp();
  });
}

function bindEditorHandlers() {
  const selectedRecord = getSelectedRecord();

  document.getElementById("toggle-record-drawer")?.addEventListener("click", () => {
    appState.sidebarOpen = !appState.sidebarOpen;
    renderApp();
  });

  document.getElementById("toggle-flag-filter")?.addEventListener("click", () => {
    appState.flagFilter = !appState.flagFilter;
    renderApp();
  });

  document.getElementById("prev-flagged")?.addEventListener("click", async () => {
    const targetId = findFlaggedNeighbor(-1);
    if (targetId) await openRecord(targetId);
  });

  document.getElementById("next-flagged")?.addEventListener("click", async () => {
    const targetId = findFlaggedNeighbor(1);
    if (targetId) await openRecord(targetId);
  });

  document.getElementById("open-results")?.addEventListener("click", async () => {
    if (!(await confirmLeaveIfDirty())) return;
    appState.currentView = "results";
    renderApp();
  });
  document.getElementById("open-audit")?.addEventListener("click", async () => {
    if (!(await confirmLeaveIfDirty())) return;
    await openAuditView();
  });
  document.getElementById("dataset-select")?.addEventListener("change", async (event) => {
    const nextDatasetId = event.target.value;
    if (nextDatasetId === appState.dataset.datasetId) return;
    if (!(await confirmLeaveIfDirty())) {
      event.target.value = appState.dataset.datasetId;
      return;
    }
    await loadRecord(nextDatasetId);
    appState.currentView = "editor";
    renderApp();
  });
  document.getElementById("record-index-input")?.addEventListener("change", async (event) => {
    const targetIndex = Number(event.target.value) - 1;
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= appState.dataset.records.length) {
      event.target.value = String(selectedRecord.record.index + 1);
      return;
    }
    await openRecord(appState.dataset.records[targetIndex].id);
  });

  document.querySelectorAll("[data-record-id]").forEach((element) => {
    element.addEventListener("click", async () => {
      await openRecord(element.dataset.recordId);
    });
  });

  document.getElementById("human-probability")?.addEventListener("input", (event) => {
    appState.form.humanProbability = event.target.value;
    renderActionBarOnly();
  });
  document.getElementById("human-detector-json")?.addEventListener("input", (event) => {
    appState.form.humanDetectorJson = event.target.value;
    renderActionBarOnly();
  });
  document.getElementById("ai-model-name")?.addEventListener("input", (event) => {
    appState.form.aiModelName = event.target.value;
    renderActionBarOnly();
  });
  document.getElementById("ai-generated-text")?.addEventListener("input", (event) => {
    appState.form.aiGeneratedText = event.target.value;
    updateAiDerivedUI();
    renderActionBarOnly();
  });
  document.getElementById("ai-probability")?.addEventListener("input", (event) => {
    appState.form.aiProbability = event.target.value;
    renderActionBarOnly();
  });
  document.getElementById("ai-detector-json")?.addEventListener("input", (event) => {
    appState.form.aiDetectorJson = event.target.value;
    renderActionBarOnly();
  });

  document.querySelectorAll("[data-file-side]").forEach((input) => {
    input.addEventListener("change", async () => {
      const files = Array.from(input.files || []);
      if (files.length === 0) return;
      const attachments = await Promise.all(
        files.map(
          (file) =>
            new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve({
                  fileName: file.name,
                  mimeType: file.type || "application/octet-stream",
                  sizeBytes: file.size,
                  dataUrl: String(reader.result),
                });
              reader.onerror = () => reject(reader.error || new Error("Failed to read file"));
              reader.readAsDataURL(file);
            })
        )
      );
      appState.form[input.dataset.fileSide] = [
        ...appState.form[input.dataset.fileSide],
        ...attachments,
      ];
      renderApp();
    });
  });

  document.querySelectorAll("[data-remove-side]").forEach((button) => {
    button.addEventListener("click", () => {
      const side = button.dataset.removeSide;
      const index = Number(button.dataset.removeIndex);
      appState.form[side] = appState.form[side].filter((_, itemIndex) => itemIndex !== index);
      renderApp();
    });
  });

  document.getElementById("save-record")?.addEventListener("click", async () => {
    await handleSave();
  });
  document.getElementById("previous-record-bottom")?.addEventListener("click", () => {
    navigateRelative(-1);
  });
  document.getElementById("next-record-bottom")?.addEventListener("click", () => {
    navigateRelative(1);
  });
  document.getElementById("export-record")?.addEventListener("click", () => {
    const exportPayload = buildExportPayload(appState.dataset, appState.form);
    downloadJsonFile(
      buildExportFileName(selectedRecord.record.index),
      exportPayload
    );
    appState.flashMessage = "Поточний запис експортовано.";
    renderApp();
  });
}

function bindResultsHandlers() {
  document.getElementById("back-to-editor")?.addEventListener("click", () => {
    appState.currentView = "editor";
    renderApp();
  });
  document.querySelectorAll("[data-open-record]").forEach((button) => {
    button.addEventListener("click", async () => {
      await openRecord(button.dataset.openRecord);
    });
  });
}

function bindAuditHandlers() {
  document.getElementById("back-to-editor")?.addEventListener("click", () => {
    appState.currentView = "editor";
    renderApp();
  });
  document.getElementById("audit-select")?.addEventListener("change", async (event) => {
    await loadAudit(event.target.value);
    renderApp();
  });
  document.getElementById("audit-search")?.addEventListener("input", (event) => {
    appState.auditSearchTerm = event.target.value;
    ensureSelectedAuditEntryVisible();
    renderApp();
  });
  document.getElementById("audit-rule-filter")?.addEventListener("change", (event) => {
    appState.auditSelectedRule = event.target.value;
    ensureSelectedAuditEntryVisible();
    renderApp();
  });
  document.querySelectorAll("[data-audit-entry-id]").forEach((button) => {
    button.addEventListener("click", () => {
      appState.selectedAuditEntryId = button.dataset.auditEntryId;
      renderApp();
    });
  });
}

function updateAiDerivedUI() {
  const aiText = document.getElementById("ai-generated-text");
  const aiWordCount = document.getElementById("ai-word-count");
  if (aiText && aiWordCount) {
    aiWordCount.textContent = String(countWords(aiText.value));
  }
}

function renderActionBarOnly() {
  const actionBar = document.querySelector(".action-bar");
  if (!actionBar || appState.currentView !== "editor") return;
  const saveStatus = getSaveStatus();
  const validation = getValidation();
  actionBar.outerHTML = renderSaveActionBar({
    saveStatusLabel: saveStatus.label,
    saveStatusTone: saveStatus.tone,
    recordStatusLabel: getRecordCompletionStatus(),
    validationIssues: validation.issues,
    isSaving: appState.saveState === "saving",
    canGoPrevious: getSelectedRecord().record.index > 0,
    canGoNext: getSelectedRecord().record.index < appState.dataset.records.length - 1,
  });
  document.getElementById("save-record")?.addEventListener("click", async () => {
    await handleSave();
  });
  document.getElementById("previous-record-bottom")?.addEventListener("click", () => {
    navigateRelative(-1);
  });
  document.getElementById("next-record-bottom")?.addEventListener("click", () => {
    navigateRelative(1);
  });
  document.getElementById("export-record")?.addEventListener("click", () => {
    const exportPayload = buildExportPayload(appState.dataset, appState.form);
    downloadJsonFile(
      buildExportFileName(getSelectedRecord().record.index),
      exportPayload
    );
    appState.flashMessage = "Current record exported.";
    renderApp();
  });
}

function renderApp() {
  const app = document.getElementById("app");
  if (!appState.dataset || !appState.form) {
    app.innerHTML = `<div class="shell"><div class="loading-card">Завантаження benchmark tool…</div></div>`;
    return;
  }

  app.innerHTML =
    appState.currentView === "results"
      ? renderResultsMode()
      : appState.currentView === "audit"
        ? renderAuditMode()
        : renderEditorView();

  bindSharedHandlers();
  if (appState.currentView === "editor") {
    bindEditorHandlers();
    updateAiDerivedUI();
  } else if (appState.currentView === "audit") {
    bindAuditHandlers();
  } else {
    bindResultsHandlers();
  }
}

async function handleSave() {
  appState.saveState = "saving";
  appState.saveError = "";
  appState.flashMessage = "";
  renderApp();

  try {
    const payload = buildSavePayload(appState.form);
    const dataset = await saveRecord(appState.dataset.datasetId, appState.currentRecordId, payload);
    appState.dataset = dataset;
    appState.currentDatasetId = dataset.datasetId;
    appState.form = createFormFromRecord(dataset.selectedRecord);
    appState.baselineSnapshot = buildFormSnapshot(appState.form);
    appState.lastSavedAt = dataset.allRecords?.[appState.currentRecordId]?.updatedAt || "";
    appState.saveState = "saved";
    appState.flashMessage = "Запис збережено.";
  } catch (error) {
    appState.saveState = "error";
    appState.saveError = error instanceof Error ? error.message : "Помилка збереження";
    appState.flashMessage = appState.saveError;
  }

  renderApp();
}

async function confirmLeaveIfDirty() {
  if (!isDirty()) return true;
  return window.confirm("Є незбережені зміни. Перейти без збереження?");
}

async function openRecord(recordId) {
  if (!(await confirmLeaveIfDirty())) return;
  await loadRecord(appState.dataset.datasetId, recordId);
  appState.currentView = "editor";
  renderApp();
}

async function navigateRelative(offset) {
  const selectedRecord = getSelectedRecord();
  const targetIndex = selectedRecord.record.index + offset;
  const targetRecord = appState.dataset.records[targetIndex];
  if (!targetRecord) return;
  await openRecord(targetRecord.id);
}

async function loadAudit(auditId) {
  appState.currentAudit = await fetchCleaningAudit(auditId);
  appState.auditSearchTerm = "";
  appState.auditSelectedRule = "";
  appState.selectedAuditEntryId = appState.currentAudit.entries?.[0]?.id || "";
}

function getFilteredAuditEntries() {
  const entries = appState.currentAudit?.entries || [];
  const searchTerm = appState.auditSearchTerm.trim().toLowerCase();
  const selectedRule = appState.auditSelectedRule;

  return entries.filter((entry) => {
    const matchesRule = !selectedRule || (entry.rules || []).includes(selectedRule);
    const haystack = `${entry.id || ""} ${entry.title || ""}`.toLowerCase();
    const matchesSearch = !searchTerm || haystack.includes(searchTerm);
    return matchesRule && matchesSearch;
  });
}

function ensureSelectedAuditEntryVisible() {
  const filteredEntries = getFilteredAuditEntries();
  if (!filteredEntries.length) {
    appState.selectedAuditEntryId = "";
    return;
  }
  if (!filteredEntries.some((entry) => String(entry.id) === String(appState.selectedAuditEntryId))) {
    appState.selectedAuditEntryId = filteredEntries[0].id || "";
  }
}

async function openAuditView() {
  const catalogResponse = await fetchCleaningAudits();
  appState.auditCatalog = catalogResponse.audits || [];
  if (!appState.auditCatalog.length) {
    appState.flashMessage = "Не знайдено жодного audit report.";
    renderApp();
    return;
  }
  const preferredAudit =
    appState.auditCatalog.find((audit) => audit.datasetId === appState.dataset.datasetId) ||
    appState.auditCatalog[0];
  await loadAudit(preferredAudit.id);
  appState.currentView = "audit";
  renderApp();
}

window.addEventListener("beforeunload", (event) => {
  if (!isDirty()) return;
  event.preventDefault();
  event.returnValue = "";
});

async function boot() {
  await loadRecord();
  try {
    const catalogResponse = await fetchCleaningAudits();
    appState.auditCatalog = catalogResponse.audits || [];
  } catch {
    appState.auditCatalog = [];
  }
  renderApp();
}

boot().catch((error) => {
  const app = document.getElementById("app");
  app.innerHTML = `<div class="shell"><div class="loading-card">Не вдалося завантажити benchmark tool: ${escapeHtml(error.message)}</div></div>`;
});
