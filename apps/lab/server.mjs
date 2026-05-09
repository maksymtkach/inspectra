import { createServer } from "http";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3010);
const STATE_DIR = path.join(__dirname, "data");
const LEGACY_STATE_PATH = path.join(STATE_DIR, "experiment-state.json");
const STATES_DIR = path.join(STATE_DIR, "states");
const EVIDENCE_DIR = path.join(STATE_DIR, "evidence");
const AUDIT_DIR = path.join(STATE_DIR, "audits");
const PUBLIC_DIR = path.join(__dirname, "public");
const DATASETS_DIR = path.resolve(__dirname, "../ml/data/datasets");
const DEFAULT_DATASET_ID = "human_extra_100_v2";
const DETECTOR_API_URL =
  process.env.DETECTOR_API_URL || process.env.BENCHMARK_DETECTOR_API_URL || "http://localhost:3001/detector";

const datasetCache = new Map();

const QUALITY_FOOTER_PATTERNS = [
  "завантажити цей твір",
  "укрліб ©",
  "сторінку згенеровано",
  "при використанні матеріалів сайту",
  "головна\n\nконтакти",
];

function findFooterStart(text) {
  const textLower = text.toLowerCase();
  let earliest = -1;
  for (const pattern of QUALITY_FOOTER_PATTERNS) {
    const idx = textLower.indexOf(pattern);
    if (idx < 0) continue;
    const lineStart = text.lastIndexOf("\n", idx);
    const pos = lineStart < 0 ? 0 : lineStart;
    if (earliest < 0 || pos < earliest) earliest = pos;
  }
  return earliest;
}

function countWords(text) {
  return String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function average(values) {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function clampProbability(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  return Math.max(0, Math.min(100, Number(value)));
}

function sanitizeFileName(fileName) {
  return String(fileName || "evidence.bin").replace(/[^a-zA-Z0-9._-]/g, "_");
}

function decodeDataUrl(dataUrl) {
  const match = String(dataUrl).match(/^data:([^;,]+)?(;base64)?,(.*)$/);
  if (!match) return null;
  const mimeType = match[1] || "application/octet-stream";
  const isBase64 = Boolean(match[2]);
  const payload = match[3] || "";
  const buffer = isBase64
    ? Buffer.from(payload, "base64")
    : Buffer.from(decodeURIComponent(payload), "utf8");
  return { mimeType, buffer };
}

function sanitizeDatasetId(datasetId) {
  return String(datasetId || "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/^_+|_+$/g, "");
}

function parseJsonLine(line) {
  try {
    return JSON.parse(line);
  } catch {
    return JSON.parse(line.replace(/\bNaN\b/g, "null"));
  }
}

function buildDatasetTitle(datasetId) {
  return `GPTZero benchmark / ${datasetId}`;
}

function buildDatasetRegistry() {
  const datasetFiles = readdirSync(DATASETS_DIR)
    .filter((fileName) => fileName.endsWith(".jsonl"))
    .sort((left, right) => {
      if (left === `${DEFAULT_DATASET_ID}.jsonl`) return -1;
      if (right === `${DEFAULT_DATASET_ID}.jsonl`) return 1;
      return left.localeCompare(right);
    });

  const registry = datasetFiles.map((fileName) => {
    const filePath = path.join(DATASETS_DIR, fileName);
    const datasetId = fileName.replace(/\.jsonl$/i, "");
    const lineCount = readFileSync(filePath, "utf8")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean).length;

    return {
      id: datasetId,
      fileName,
      filePath,
      title: buildDatasetTitle(datasetId),
      totalRecords: lineCount,
    };
  });

  if (registry.length === 0) {
    throw new Error(`No JSONL datasets found in ${DATASETS_DIR}`);
  }

  return registry;
}

const datasetRegistry = buildDatasetRegistry();

function resolveDatasetId(datasetId) {
  const normalizedId = sanitizeDatasetId(datasetId) || DEFAULT_DATASET_ID;
  const match = datasetRegistry.find((dataset) => dataset.id === normalizedId);
  return match ? match.id : datasetRegistry[0].id;
}

function getDatasetMeta(datasetId) {
  const resolvedId = resolveDatasetId(datasetId);
  return datasetRegistry.find((dataset) => dataset.id === resolvedId);
}

function getStatePath(datasetId) {
  if (datasetId === DEFAULT_DATASET_ID && existsSync(LEGACY_STATE_PATH)) {
    return LEGACY_STATE_PATH;
  }
  return path.join(STATES_DIR, `${sanitizeDatasetId(datasetId)}.json`);
}

function ensureStateFile(datasetId) {
  if (!existsSync(STATE_DIR)) mkdirSync(STATE_DIR, { recursive: true });
  if (!existsSync(STATES_DIR)) mkdirSync(STATES_DIR, { recursive: true });
  if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });
  if (!existsSync(AUDIT_DIR)) mkdirSync(AUDIT_DIR, { recursive: true });

  const statePath = getStatePath(datasetId);
  if (!existsSync(statePath)) {
    writeFileSync(
      statePath,
      JSON.stringify({ datasetId, records: {} }, null, 2),
      "utf8"
    );
  }
}

function readState(datasetId) {
  ensureStateFile(datasetId);
  return JSON.parse(readFileSync(getStatePath(datasetId), "utf8"));
}

function writeState(datasetId, state) {
  ensureStateFile(datasetId);
  writeFileSync(getStatePath(datasetId), JSON.stringify(state, null, 2), "utf8");
}

function getDatasetRecords(datasetId) {
  const resolvedId = resolveDatasetId(datasetId);
  if (datasetCache.has(resolvedId)) {
    return datasetCache.get(resolvedId);
  }

  const datasetMeta = getDatasetMeta(resolvedId);
  const content = readFileSync(datasetMeta.filePath, "utf8");
  const records = content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const row = parseJsonLine(line);
      const text = String(row.text || "");

      const footerStart = findFooterStart(text);
      const qualityFlags = footerStart >= 0 ? ["footer"] : [];

      return {
        id: row.id,
        index,
        title: row.title || `Record ${index + 1}`,
        text,
        wordCount: row.word_count || row.generated_word_count || countWords(text),
        charCount: row.char_count || text.length,
        section: row.section || "",
        domain: row.domain || "",
        language: row.language || "uk",
        authorContext: row.author_context || "",
        sourceUrl: row.source_url || "",
        publishedAt: row.published_at || row.publication_date || "",
        qualityFlags,
        footerStart,
      };
    });

  datasetCache.set(resolvedId, records);
  return records;
}

function normalizeStoredAttachment(datasetId, recordId, side, attachment) {
  if (attachment.path) {
    return {
      id: attachment.id || randomUUID(),
      fileName: attachment.fileName,
      mimeType: attachment.mimeType || "application/octet-stream",
      sizeBytes: attachment.sizeBytes || 0,
      path: attachment.path,
      url:
        attachment.url ||
        `/evidence/${datasetId}/${recordId}/${side}/${path.basename(attachment.path)}`,
    };
  }

  if (attachment.dataUrl) {
    const decoded = decodeDataUrl(attachment.dataUrl);
    if (!decoded) return null;

    const folderPath = path.join(EVIDENCE_DIR, datasetId, recordId, side);
    if (!existsSync(folderPath)) mkdirSync(folderPath, { recursive: true });

    const storedFileName = `${Date.now()}-${randomUUID()}-${sanitizeFileName(attachment.fileName)}`;
    const absolutePath = path.join(folderPath, storedFileName);
    writeFileSync(absolutePath, decoded.buffer);

    return {
      id: attachment.id || randomUUID(),
      fileName: attachment.fileName,
      mimeType: attachment.mimeType || decoded.mimeType,
      sizeBytes: attachment.sizeBytes || decoded.buffer.length,
      path: absolutePath,
      url: `/evidence/${datasetId}/${recordId}/${side}/${storedFileName}`,
    };
  }

  return null;
}

function removeStoredAttachments(attachments) {
  for (const attachment of attachments || []) {
    if (attachment?.path && existsSync(attachment.path)) {
      try {
        unlinkSync(attachment.path);
      } catch {
        // Ignore unlink failures for stale files.
      }
    }
  }
}

const DOMAIN_STYLE_NOTES = {
  essay_ukr_language: [
    "Пиши як шкільний твір-роздум або твір-опис: просто, зв'язно, природною українською мовою.",
    "Тримай тон живим і людським, без академічної сухості та без надмірно складних конструкцій.",
  ],
  essay_ukr_lit: [
    "Пиши як шкільний твір з української літератури: зрозуміло, послідовно, з природним аналізом теми або образів.",
    "Текст має звучати як хороша людська письмова робота учня або студента, а не як шаблонний конспект.",
  ],
  essay_world_lit: [
    "Пиши як навчальний твір із зарубіжної літератури: аналітично, але просто й природно.",
    "Розкривай тему через ідеї, персонажів або проблематику твору без надмірної академічності.",
  ],
  qa_ukr_lit: [
    "Пиши як коротку, але повну навчальну відповідь з літератури: чітко, послідовно і без зайвого пафосу.",
    "Тон має бути природний і змістовний, ніби це відповідь добре підготовленої людини, а не довідковий шаблон.",
  ],
  refserat_ukr_lit: [
    "Пиши як реферативний або навчально-оглядовий текст: структурно, спокійно, інформативно.",
    "Тримай більш формальний тон, ніж в есе, але без канцеляриту і без штучної енциклопедичності.",
  ],
  investigative: [
    "Пиши як журналістський розбір або розслідувальний матеріал: фактично, щільно, переконливо.",
    "Тон має бути серйозний і інформативний, з акцентом на деталі, контекст і причинно-наслідкові зв'язки.",
  ],
  medicine_article: [
    "Пиши як популярний або інформаційний медичний матеріал: ясно, обережно, пояснювально.",
    "Тон має бути точний і спокійний, без сенсаційності, але зрозумілий для читача без вузької спеціалізації.",
  ],
  news_interview: [
    "Пиши як газетне або онлайн-інтерв'ю з виразним голосом співрозмовника і природною подачею.",
    "Залишай журналістський стиль живим і конкретним, без штучної рівномірності.",
  ],
  news_default: [
    "Пиши як новинний або суспільно-політичний матеріал: чітко, інформативно, без художніх прикрас.",
    "Тон має бути журналістський, природний і конкретний, з нормальним людським ритмом викладу.",
  ],
  default: [
    "Пиши природною українською мовою, без шаблонної академічності та без AI-подібної сухості.",
    "Зберігай логічний, людський виклад думки, ніби це справді написав автор вручну.",
  ],
};

function getSourceStyleNotes(record) {
  if (DOMAIN_STYLE_NOTES[record.domain]) {
    return DOMAIN_STYLE_NOTES[record.domain];
  }

  if (record.domain.startsWith("news_")) {
    return record.domain === "news_interview"
      ? DOMAIN_STYLE_NOTES.news_interview
      : DOMAIN_STYLE_NOTES.news_default;
  }

  return DOMAIN_STYLE_NOTES.default;
}

function buildPromptDetails(record) {
  const minimumWordCount = Math.max(50, Math.floor(record.wordCount * 0.85));
  const maximumWordCount = Math.ceil(record.wordCount * 1.15);
  const styleNotes = getSourceStyleNotes(record);
  const prompt = [
    "Напиши новий оригінальний текст українською мовою на тему, задану заголовком нижче.",
    `Заголовок: "${record.title}"`,
    record.authorContext ? `Орієнтуйся на тему, пов'язану з: ${record.authorContext}.` : null,
    `Цільовий обсяг: близько ${record.wordCount} слів; допустимий діапазон ${minimumWordCount}-${maximumWordCount} слів.`,
    "Текст має бути повністю новим: не перефразовуй корпусний приклад і не копіюй його формулювання чи композицію.",
    "Збережи лише тему, рівень складності, глибину розкриття і відчуття природного людського письма.",
    "Стиль письма:",
    ...styleNotes.map((note) => `- ${note}`),
    "Не додавай службових вступів, списків без потреби, згадок про штучний інтелект чи пояснень того, як саме був написаний текст.",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    prompt,
    targetWordCount: record.wordCount,
    minimumWordCount,
    maximumWordCount,
    styleNotes,
  };
}

async function detectText(text) {
  if (countWords(text) < 40) return null;

  try {
    const response = await fetch(DETECTOR_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) return null;
    const result = await response.json();
    return {
      probability: Math.round(Number(result.probability || 0) * 10000) / 100,
      label: result.label || "uncertain",
      confidence: result.confidence ?? null,
      result,
    };
  } catch {
    return null;
  }
}

function getStoredRecord(state, recordId) {
  return (
    state.records[recordId] || {
      human: {
        gptZeroAiProbability: null,
        comment: "",
        detectorJson: "",
        attachments: [],
        detector: null,
      },
      ai: {
        modelName: "",
        generatedText: "",
        generatedWordCount: 0,
        gptZeroAiProbability: null,
        comment: "",
        detectorJson: "",
        attachments: [],
        detector: null,
      },
      updatedAt: null,
    }
  );
}

function materializeAttachments(datasetId, recordId, side, attachments) {
  return (attachments || [])
    .map((attachment) => normalizeStoredAttachment(datasetId, recordId, side, attachment))
    .filter(Boolean);
}

function getStatus(storedRecord) {
  return {
    humanCompleted: storedRecord.human.gptZeroAiProbability !== null,
    aiCompleted:
      Boolean(storedRecord.ai.modelName.trim()) &&
      Boolean(storedRecord.ai.generatedText.trim()) &&
      storedRecord.ai.gptZeroAiProbability !== null,
  };
}

function isGptZeroWrong(expected, probability) {
  if (probability === null || probability === undefined) return false;
  return expected === "human" ? probability >= 50 : probability < 50;
}

function isDetectorWrong(expected, detector) {
  if (!detector || detector.label === "uncertain") return false;
  return expected === "human" ? detector.label === "ai" : detector.label === "human";
}

function isDetectorUncertain(detector) {
  return detector && detector.label === "uncertain";
}

function buildMetrics(datasetId, datasetRecords, state) {
  const entries = datasetRecords.map((record) => ({
    record,
    stored: getStoredRecord(state, record.id),
  }));

  function summarize(side) {
    const expected = side === "human" ? "human" : "ai";
    const completed = entries.filter(({ stored }) => {
      const status = getStatus(stored);
      return side === "human" ? status.humanCompleted : status.aiCompleted;
    });
    const evaluated = entries.filter(({ stored }) =>
      side === "human"
        ? stored.human.gptZeroAiProbability !== null
        : stored.ai.gptZeroAiProbability !== null && stored.ai.generatedText.trim()
    );
    const gaps = evaluated
      .map(({ stored }) => {
        const recordSide = stored[side];
        if (!recordSide.detector) return null;
        return Math.abs(recordSide.gptZeroAiProbability - recordSide.detector.probability);
      })
      .filter((value) => value !== null);

    return {
      evaluatedCount: evaluated.length,
      completedCount: completed.length,
      averageProbabilityGap: average(gaps),
      gptZeroWrongCount: evaluated.filter(({ stored }) =>
        isGptZeroWrong(expected, stored[side].gptZeroAiProbability)
      ).length,
      detectorWrongCount: evaluated.filter(({ stored }) =>
        isDetectorWrong(expected, stored[side].detector)
      ).length,
      detectorUncertainCount: evaluated.filter(({ stored }) =>
        isDetectorUncertain(stored[side].detector)
      ).length,
    };
  }

  return {
    datasetId,
    totalRecords: datasetRecords.length,
    fullyCompletedRecords: entries.filter(({ stored }) => {
      const status = getStatus(stored);
      return status.humanCompleted && status.aiCompleted;
    }).length,
    human: summarize("human"),
    ai: summarize("ai"),
  };
}

function buildDatasetCatalog(activeDatasetId) {
  return datasetRegistry.map((dataset) => ({
    id: dataset.id,
    fileName: dataset.fileName,
    title: dataset.title,
    totalRecords: dataset.totalRecords,
    isActive: dataset.id === activeDatasetId,
  }));
}

function buildDatasetResponse(datasetId, selectedRecordId) {
  const resolvedDatasetId = resolveDatasetId(datasetId);
  const datasetMeta = getDatasetMeta(resolvedDatasetId);
  const datasetRecords = getDatasetRecords(resolvedDatasetId);
  const state = readState(resolvedDatasetId);
  const selectedRecord =
    datasetRecords.find((record) => record.id === selectedRecordId) || datasetRecords[0];
  const stored = getStoredRecord(state, selectedRecord.id);
  const status = getStatus(stored);
  const allRecords = Object.fromEntries(
    datasetRecords.map((record) => [record.id, getStoredRecord(state, record.id)])
  );

  return {
    datasetId: resolvedDatasetId,
    datasetFileName: datasetMeta.fileName,
    datasetPath: datasetMeta.filePath,
    datasetCatalog: buildDatasetCatalog(resolvedDatasetId),
    title: datasetMeta.title,
    description:
      "Локальний benchmark tool для перегляду довільного JSONL-датасету, ручної перевірки GPTZero та порівняння з власним detector.",
    totalRecords: datasetRecords.length,
    records: datasetRecords.map((record) => {
      const recordState = getStoredRecord(state, record.id);
      return {
        id: record.id,
        index: record.index,
        title: record.title,
        wordCount: record.wordCount,
        status: getStatus(recordState),
        qualityFlags: record.qualityFlags,
      };
    }),
    metrics: buildMetrics(resolvedDatasetId, datasetRecords, state),
    allRecords,
    selectedRecord: {
      datasetId: resolvedDatasetId,
      record: selectedRecord,
      promptDetails: buildPromptDetails(selectedRecord),
      humanEvaluation: stored.human,
      aiEvaluation: stored.ai,
      status,
    },
  };
}

async function saveRecord(datasetId, recordId, payload) {
  const resolvedDatasetId = resolveDatasetId(datasetId);
  const datasetRecords = getDatasetRecords(resolvedDatasetId);
  const state = readState(resolvedDatasetId);
  const datasetRecord = datasetRecords.find((record) => record.id === recordId);
  if (!datasetRecord) throw new Error("Benchmark record not found");

  const existing = getStoredRecord(state, recordId);
  const nextHuman = {
    gptZeroAiProbability: clampProbability(payload?.humanEvaluation?.gptZeroAiProbability),
    comment: String(payload?.humanEvaluation?.comment || ""),
    detectorJson: String(payload?.humanEvaluation?.detectorJson || ""),
    attachments: [],
    detector: existing.human.detector,
  };

  const generatedText = String(payload?.aiEvaluation?.generatedText || "");
  const nextAi = {
    modelName: String(payload?.aiEvaluation?.modelName || ""),
    generatedText,
    generatedWordCount: countWords(generatedText),
    gptZeroAiProbability: clampProbability(payload?.aiEvaluation?.gptZeroAiProbability),
    comment: String(payload?.aiEvaluation?.comment || ""),
    detectorJson: String(payload?.aiEvaluation?.detectorJson || ""),
    attachments: [],
    detector: existing.ai.detector,
  };

  nextHuman.detector = await detectText(datasetRecord.text);
  nextAi.detector = generatedText.trim() ? await detectText(generatedText) : null;

  removeStoredAttachments(existing.human.attachments);
  removeStoredAttachments(existing.ai.attachments);

  nextHuman.attachments = materializeAttachments(
    resolvedDatasetId,
    recordId,
    "human",
    Array.isArray(payload?.humanEvaluation?.attachments)
      ? payload.humanEvaluation.attachments
      : []
  );
  nextAi.attachments = materializeAttachments(
    resolvedDatasetId,
    recordId,
    "ai",
    Array.isArray(payload?.aiEvaluation?.attachments)
      ? payload.aiEvaluation.attachments
      : []
  );

  state.records[recordId] = {
    human: nextHuman,
    ai: nextAi,
    updatedAt: new Date().toISOString(),
  };

  writeState(resolvedDatasetId, state);
  return buildDatasetResponse(resolvedDatasetId, recordId);
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

function sendFile(response, filePath) {
  const extension = path.extname(filePath);
  const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
  };
  response.writeHead(200, { "Content-Type": types[extension] || "text/plain; charset=utf-8" });
  response.end(readFileSync(filePath));
}

function sendPublicAsset(response, requestPath) {
  const normalizedPath = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, "");
  const assetPath = path.join(PUBLIC_DIR, normalizedPath);

  if (!assetPath.startsWith(PUBLIC_DIR) || !existsSync(assetPath)) {
    response.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ error: "Asset not found" }));
    return;
  }

  return sendFile(response, assetPath);
}

function sendBinaryFile(response, filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const types = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".json": "application/json; charset=utf-8",
    ".pdf": "application/pdf",
    ".txt": "text/plain; charset=utf-8",
  };

  if (!existsSync(filePath)) {
    response.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ error: "Evidence file not found" }));
    return;
  }

  response.writeHead(200, { "Content-Type": types[extension] || "application/octet-stream" });
  response.end(readFileSync(filePath));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 25 * 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    request.on("end", () => {
      if (!body) resolve({});
      else resolve(JSON.parse(body));
    });
    request.on("error", reject);
  });
}

function listAuditReports() {
  ensureStateFile(DEFAULT_DATASET_ID);
  return readdirSync(AUDIT_DIR)
    .filter((fileName) => fileName.endsWith(".json"))
    .sort()
    .map((fileName) => {
      const filePath = path.join(AUDIT_DIR, fileName);
      const report = JSON.parse(readFileSync(filePath, "utf8"));
      return {
        id: fileName.replace(/\.json$/i, ""),
        fileName,
        datasetId:
          sanitizeDatasetId(path.basename(report.input_path || "", ".jsonl")) ||
          sanitizeDatasetId(path.basename(report.output_path || "", ".jsonl")) ||
          fileName.replace(/\.json$/i, ""),
        inputPath: report.input_path || "",
        outputPath: report.output_path || "",
        totalRecords: report.total_records || 0,
        changedRecords: report.changed_records || 0,
        changedByRule: report.changed_by_rule || {},
        changedBySection: report.changed_by_section || {},
      };
    });
}

function readAuditReport(auditId) {
  const fileName = `${sanitizeDatasetId(auditId)}.json`;
  const filePath = path.join(AUDIT_DIR, fileName);
  if (!existsSync(filePath)) {
    throw new Error("Audit report not found");
  }
  const report = JSON.parse(readFileSync(filePath, "utf8"));
  return {
    id: fileName.replace(/\.json$/i, ""),
    fileName,
    ...report,
  };
}

createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host}`);

  if (request.method === "GET" && url.pathname === "/api/dataset") {
    const datasetId = resolveDatasetId(url.searchParams.get("datasetId"));
    return sendJson(
      response,
      200,
      buildDatasetResponse(datasetId, url.searchParams.get("recordId"))
    );
  }

  if (request.method === "GET" && url.pathname === "/api/cleaning-audits") {
    return sendJson(response, 200, { audits: listAuditReports() });
  }

  if (request.method === "GET" && url.pathname.startsWith("/api/cleaning-audits/")) {
    try {
      const auditId = decodeURIComponent(url.pathname.replace("/api/cleaning-audits/", ""));
      return sendJson(response, 200, readAuditReport(auditId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Audit report not found";
      const statusCode = message === "Audit report not found" ? 404 : 400;
      return sendJson(response, statusCode, { error: message });
    }
  }

  if (request.method === "PUT" && url.pathname.startsWith("/api/records/")) {
    try {
      const datasetId = resolveDatasetId(url.searchParams.get("datasetId"));
      const recordId = decodeURIComponent(url.pathname.replace("/api/records/", ""));
      const body = await readBody(request);
      const result = await saveRecord(datasetId, recordId, body);
      return sendJson(response, 200, result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save record";
      const statusCode = message === "Benchmark record not found" ? 404 : 400;
      return sendJson(response, statusCode, { error: message });
    }
  }

  if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    return sendFile(response, path.join(PUBLIC_DIR, "index.html"));
  }

  if (request.method === "GET" && url.pathname === "/styles.css") {
    return sendFile(response, path.join(PUBLIC_DIR, "styles.css"));
  }

  if (request.method === "GET" && url.pathname === "/app.js") {
    return sendFile(response, path.join(PUBLIC_DIR, "app.js"));
  }

  if (request.method === "GET" && url.pathname.startsWith("/js/")) {
    return sendPublicAsset(response, url.pathname.replace(/^\//, ""));
  }

  if (request.method === "GET" && url.pathname.startsWith("/evidence/")) {
    const relativePath = decodeURIComponent(url.pathname.replace("/evidence/", ""));
    const filePath = path.join(EVIDENCE_DIR, relativePath);
    return sendBinaryFile(response, filePath);
  }

  response.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify({ error: "Not found" }));
}).listen(PORT, () => {
  datasetRegistry.forEach((dataset) => ensureStateFile(dataset.id));
  console.log(`Benchmark tool running on http://localhost:${PORT}`);
  console.log(`Detector API: ${DETECTOR_API_URL}`);
  console.log(`Datasets available: ${datasetRegistry.map((dataset) => dataset.id).join(", ")}`);
});
