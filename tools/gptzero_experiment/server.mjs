import { createServer } from 'http';
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'fs';
import { resolve, dirname, join, extname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = 3131;

const DATA_FILE  = resolve(__dirname, '../../research/data/datasets/human_extra_100_v2.jsonl');
const STATE_FILE = resolve(__dirname, 'experiment_state.json');
const LOG_FILE   = resolve(__dirname, 'experiment_log.jsonl');
const PUBLIC_DIR = resolve(__dirname, 'public');

// ── Load corpus ───────────────────────────────────────────────────────────────
const TEXTS = readFileSync(DATA_FILE, 'utf8')
  .trim().split('\n').filter(Boolean)
  .map(l => JSON.parse(l));

console.log(`Loaded ${TEXTS.length} texts from ${DATA_FILE}`);

// ── State ─────────────────────────────────────────────────────────────────────
let state = existsSync(STATE_FILE)
  ? JSON.parse(readFileSync(STATE_FILE, 'utf8'))
  : { currentIndex: 0, cards: {} };

function persistState() {
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
}

function appendLog(entry) {
  appendFileSync(LOG_FILE, JSON.stringify({ ...entry, ts: new Date().toISOString() }) + '\n', 'utf8');
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript',
  '.css':  'text/css',
};

function serveFile(res, filePath) {
  try {
    const content = readFileSync(filePath);
    const mime = MIME[extname(filePath)] || 'text/plain';
    res.writeHead(200, { 'Content-Type': mime });
    res.end(content);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}

async function readBody(req) {
  return new Promise(resolve => {
    let buf = '';
    req.on('data', c => buf += c);
    req.on('end', () => { try { resolve(JSON.parse(buf)); } catch { resolve({}); } });
  });
}

function json(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

// ── Server ────────────────────────────────────────────────────────────────────
createServer(async (req, res) => {
  const path   = new URL(req.url, 'http://localhost').pathname;
  const method = req.method;

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  // GET /api/texts
  if (path === '/api/texts' && method === 'GET') {
    return json(res, TEXTS);
  }

  // GET /api/state
  if (path === '/api/state' && method === 'GET') {
    return json(res, state);
  }

  // POST /api/state
  if (path === '/api/state' && method === 'POST') {
    const body = await readBody(req);

    if (typeof body.currentIndex === 'number') {
      state.currentIndex = body.currentIndex;
    }

    if (body.card && body.card.id) {
      const { id, ...data } = body.card;
      state.cards[id] = {
        ...state.cards[id],
        ...data,
        updatedAt: new Date().toISOString(),
      };
      appendLog({ type: 'card_save', id, ...data });
    }

    persistState();
    return json(res, { ok: true });
  }

  // Static
  if (path === '/' || path === '/index.html') {
    return serveFile(res, join(PUBLIC_DIR, 'index.html'));
  }
  serveFile(res, join(PUBLIC_DIR, path));

}).listen(PORT, () => {
  console.log(`\n  GPTZero Experiment Tool → http://localhost:${PORT}`);
  console.log(`  Texts  : ${TEXTS.length}`);
  console.log(`  State  : ${STATE_FILE}`);
  console.log(`  Log    : ${LOG_FILE}\n`);
});
