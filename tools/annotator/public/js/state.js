import {
  countWords,
  normalizeAttachments,
  normalizeProbabilityInput,
} from "./utils.js";

export function createFormFromRecord(selectedRecord) {
  return {
    humanProbability:
      selectedRecord.humanEvaluation.gptZeroAiProbability === null
        ? ""
        : String(selectedRecord.humanEvaluation.gptZeroAiProbability),
    humanDetectorJson: selectedRecord.humanEvaluation.detectorJson || "",
    humanAttachments: normalizeAttachments(selectedRecord.humanEvaluation.attachments),
    aiModelName: selectedRecord.aiEvaluation.modelName || "",
    aiGeneratedText: selectedRecord.aiEvaluation.generatedText || "",
    aiProbability:
      selectedRecord.aiEvaluation.gptZeroAiProbability === null
        ? ""
        : String(selectedRecord.aiEvaluation.gptZeroAiProbability),
    aiDetectorJson: selectedRecord.aiEvaluation.detectorJson || "",
    aiAttachments: normalizeAttachments(selectedRecord.aiEvaluation.attachments),
  };
}

export function buildSavePayload(form) {
  return {
    humanEvaluation: {
      gptZeroAiProbability: normalizeProbabilityInput(form.humanProbability),
      comment: "",
      detectorJson: form.humanDetectorJson,
      attachments: form.humanAttachments,
    },
    aiEvaluation: {
      modelName: form.aiModelName.trim(),
      generatedText: form.aiGeneratedText,
      gptZeroAiProbability: normalizeProbabilityInput(form.aiProbability),
      comment: "",
      detectorJson: form.aiDetectorJson,
      attachments: form.aiAttachments,
    },
  };
}

export function buildValidation(form) {
  const issues = [];
  if (!String(form.humanProbability).trim()) {
    issues.push("Add GPTZero AI % for the human text.");
  }
  if (!String(form.aiModelName).trim()) {
    issues.push("Add the model name for the AI text.");
  }
  if (!String(form.aiGeneratedText).trim()) {
    issues.push("Paste the generated AI text.");
  }
  if (!String(form.aiProbability).trim()) {
    issues.push("Add GPTZero AI % for the AI text.");
  }

  return {
    issues,
    isComplete: issues.length === 0,
    aiWordCount: countWords(form.aiGeneratedText),
  };
}

export function buildFormSnapshot(form) {
  return {
    humanProbability: String(form.humanProbability ?? ""),
    humanDetectorJson: String(form.humanDetectorJson ?? ""),
    humanAttachments: form.humanAttachments.map((attachment) => ({
      id: attachment.id || null,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      sizeBytes: attachment.sizeBytes,
      url: attachment.url || "",
      dataUrl: attachment.dataUrl || "",
    })),
    aiModelName: String(form.aiModelName ?? ""),
    aiGeneratedText: String(form.aiGeneratedText ?? ""),
    aiProbability: String(form.aiProbability ?? ""),
    aiDetectorJson: String(form.aiDetectorJson ?? ""),
    aiAttachments: form.aiAttachments.map((attachment) => ({
      id: attachment.id || null,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      sizeBytes: attachment.sizeBytes,
      url: attachment.url || "",
      dataUrl: attachment.dataUrl || "",
    })),
  };
}

export function buildExportPayload(dataset, form) {
  const selected = dataset.selectedRecord;
  return {
    exportedAt: new Date().toISOString(),
    datasetId: dataset.datasetId,
    datasetFileName: dataset.datasetFileName,
    recordId: selected.record.id,
    recordIndex: selected.record.index,
    title: selected.record.title,
    human: {
      sourceText: selected.record.text,
      sourceWordCount: selected.record.wordCount,
      gptZeroAiProbability: normalizeProbabilityInput(form.humanProbability),
      ownDetector: selected.humanEvaluation.detector,
      rawDetectorJson: form.humanDetectorJson,
      evidence: form.humanAttachments,
    },
    ai: {
      modelName: form.aiModelName.trim(),
      generatedText: form.aiGeneratedText,
      generatedWordCount: countWords(form.aiGeneratedText),
      targetWordCount: selected.promptDetails.targetWordCount,
      minimumWordCount: selected.promptDetails.minimumWordCount,
      maximumWordCount: selected.promptDetails.maximumWordCount,
      gptZeroAiProbability: normalizeProbabilityInput(form.aiProbability),
      ownDetector: selected.aiEvaluation.detector,
      rawDetectorJson: form.aiDetectorJson,
      evidence: form.aiAttachments,
    },
    prompt: selected.promptDetails.prompt,
  };
}
