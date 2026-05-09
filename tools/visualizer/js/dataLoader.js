/**
 * DataLoader — loads, parses, and indexes dataset.jsonl.
 *
 * Responsibilities:
 *   - Fetch and parse JSONL
 *   - Build O(1) lookup index by source_id → label → entry
 *   - Provide filtered & sorted lists of source_ids (all-5-sources first)
 */

/** All known labels in preferred display order */
export const ALL_LABELS = [
  'human',
  'gemini_generation',
  'gpt_generation',
  'gemini_paraphrase',
  'gemini_humanized',
];

const LABEL_ALIASES = {
  human: 'human',
  ai_gemini: 'gemini_generation',
  ai_gpt: 'gpt_generation',
  ai_paraphrase: 'gemini_paraphrase',
  ai_humanized: 'gemini_humanized',
};

export class DataLoader {
  /** @type {Map<string, Map<string, object>>} sourceId → (label → entry) */
  #index = new Map();

  /** @type {Map<string, string>} sourceId → human title */
  #titles = new Map();

  /** @type {Set<string>} */
  #domains = new Set();

  /** @type {string[]} all ordered source_ids */
  #allSourceIds = [];

  /** @type {Set<string>} all labels present in the dataset */
  #labels = new Set();

  /**
   * Load and index a JSONL file.
   * @param {string} path
   * @param {(loaded: number, total: number|null) => void} onProgress
   * @param {{ titlePath?: string|null }} opts
   */
  async load(path, onProgress = () => { }, opts = {}) {
    const response = await fetch(path);
    if (!response.ok) {
      throw new Error(`Failed to load dataset: ${response.status} ${response.statusText}`);
    }

    const text = await response.text();
    const lines = text.split('\n');
    const totalLines = lines.length;

    const sourceIdOrder = [];
    const seenSourceIds = new Set();

    for (let i = 0; i < totalLines; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const rawEntry = JSON.parse(line);
      const entry = this.#normalizeEntry(rawEntry);
      const { source_id, label, domain } = entry;

      this.#labels.add(label);
      this.#domains.add(domain);

      if (!this.#index.has(source_id)) {
        this.#index.set(source_id, new Map());
      }
      this.#index.get(source_id).set(label, entry);

      if (!seenSourceIds.has(source_id)) {
        seenSourceIds.add(source_id);
        sourceIdOrder.push(source_id);
      }

      const title = entry.title?.trim();
      if (title && !this.#titles.has(source_id)) {
        this.#titles.set(source_id, title);
      }

      if (i % 5000 === 0) {
        onProgress(i, totalLines);
        await new Promise(r => setTimeout(r, 0));
      }
    }

    this.#allSourceIds = sourceIdOrder;
    onProgress(totalLines, totalLines);
  }

  /** @returns {string[]} sorted unique domains */
  getDomains() {
    return [...this.#domains].sort();
  }

  /** @returns {string[]} labels found in the dataset */
  getLabels() {
    return [...this.#labels].sort();
  }

  /**
   * @param {string} sourceId
   * @returns {Map<string, object>|undefined}
   */
  getEntriesBySourceId(sourceId) {
    return this.#index.get(sourceId);
  }

  /**
   * @param {string} sourceId
   * @returns {string|null}
   */
  getTitleForSourceId(sourceId) {
    return this.#titles.get(sourceId) ?? null;
  }

  /**
   * Number of labels present for a given source_id.
   * @param {string} sourceId
   * @returns {number}
   */
  getLabelCountForSourceId(sourceId) {
    return this.#index.get(sourceId)?.size ?? 0;
  }

  /**
   * Get a filtered & sorted list of source_ids.
   * Texts present in ALL 5 sources are sorted first.
   *
   * @param {object}      opts
   * @param {string[]}    opts.labels   Active labels
   * @param {string|null} opts.domain   Domain filter
   * @param {string}      opts.searchQuery  Text search query
   * @returns {string[]}
   */
  getFilteredSourceIds({ labels = [], domain = null, searchQuery = '' } = {}) {
    if (labels.length === 0) return [];

    const totalLabelCount = ALL_LABELS.length;
    const query = searchQuery.toLowerCase();

    const filtered = this.#allSourceIds.filter(sourceId => {
      const entries = this.#index.get(sourceId);
      if (!entries) return false;

      // Domain filter
      if (domain) {
        let domainMatch = false;
        for (const entry of entries.values()) {
          if (entry.domain === domain) { domainMatch = true; break; }
        }
        if (!domainMatch) return false;
      }

      // Text search — match in any entry's text for this source_id
      if (query) {
        let textMatch = false;
        for (const entry of entries.values()) {
          if (entry.text && entry.text.toLowerCase().includes(query)) {
            textMatch = true;
            break;
          }
        }
        if (!textMatch) return false;
      }

      // Must have at least one of the requested labels
      return labels.some(l => entries.has(l));
    });

    // Sort: source_ids with all 5 labels first, then by label count desc
    filtered.sort((a, b) => {
      const countA = this.#index.get(a)?.size ?? 0;
      const countB = this.#index.get(b)?.size ?? 0;
      const allA = countA >= totalLabelCount ? 1 : 0;
      const allB = countB >= totalLabelCount ? 1 : 0;
      if (allA !== allB) return allB - allA; // all-5 first
      return countB - countA; // then by count desc
    });

    return filtered;
  }

  /** @returns {number} */
  get totalSourceIds() {
    return this.#allSourceIds.length;
  }

  #normalizeEntry(entry) {
    const normalized = { ...entry };
    normalized.source_id = normalized.source_id ?? normalized.sourceId ?? normalized.id;
    normalized.label = LABEL_ALIASES[normalized.label ?? normalized.dataset_label] ?? normalized.label ?? normalized.dataset_label;
    normalized.domain = normalized.domain ?? 'unknown';
    normalized.word_count = normalized.word_count ?? normalized.generated_word_count ?? normalized.text?.split(/\s+/).filter(Boolean).length ?? 0;
    return normalized;
  }
}
