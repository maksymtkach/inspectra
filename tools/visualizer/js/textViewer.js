/**
 * TextViewer — renders comparison cards with rich metadata and handles pagination.
 *
 * Responsibilities:
 *   - Render side-by-side text cards for a given source_id
 *   - Display detailed per-entry metadata (id, source_id, domain, word count, char count, label)
 *   - Show a source-id header with completeness badge
 *   - Handle pagination (prev/next, page input, keyboard arrows)
 *   - Show N/A state when a label is missing
 */

import { ALL_LABELS } from './dataLoader.js';

export class TextViewer {
    /** @type {HTMLElement} */
    #paginationEl;
    /** @type {HTMLElement} */
    #gridEl;
    /** @type {HTMLElement} */
    #emptyEl;

    /** @type {string[]} current filtered source_ids */
    #sourceIds = [];
    /** @type {string[]} currently active labels (ordered) */
    #labels = [];
    /** @type {number} */
    #currentIndex = 0;

    /** @type {import('./dataLoader.js').DataLoader} */
    #dataLoader;

    #btnPrev;
    #btnNext;
    #pageInput;
    #pageTotal;

    /**
     * @param {HTMLElement} paginationEl
     * @param {HTMLElement} gridEl
     * @param {HTMLElement} emptyEl
     * @param {import('./dataLoader.js').DataLoader} dataLoader
     */
    constructor(paginationEl, gridEl, emptyEl, dataLoader) {
        this.#paginationEl = paginationEl;
        this.#gridEl = gridEl;
        this.#emptyEl = emptyEl;
        this.#dataLoader = dataLoader;

        this.#buildPagination();
        this.#bindKeyboard();
    }

    #buildPagination() {
        this.#paginationEl.innerHTML = '';

        this.#btnPrev = this.#createButton('‹', () => this.#goToPage(this.#currentIndex - 1));
        this.#paginationEl.appendChild(this.#btnPrev);

        const group = document.createElement('div');
        group.className = 'page-input-group';

        this.#pageInput = document.createElement('input');
        this.#pageInput.type = 'number';
        this.#pageInput.className = 'page-input';
        this.#pageInput.min = 1;

        const handlePageInput = () => {
            const val = parseInt(this.#pageInput.value, 10);
            if (!isNaN(val)) this.#goToPage(val - 1);
        };
        this.#pageInput.addEventListener('change', handlePageInput);
        this.#pageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') handlePageInput();
        });

        const separator = document.createElement('span');
        separator.textContent = ' / ';

        this.#pageTotal = document.createElement('span');
        this.#pageTotal.className = 'page-total';

        group.append(this.#pageInput, separator, this.#pageTotal);
        this.#paginationEl.appendChild(group);

        this.#btnNext = this.#createButton('›', () => this.#goToPage(this.#currentIndex + 1));
        this.#paginationEl.appendChild(this.#btnNext);
    }

    /**
     * @param {string} text
     * @param {() => void} onClick
     * @returns {HTMLButtonElement}
     */
    #createButton(text, onClick) {
        const btn = document.createElement('button');
        btn.textContent = text;
        btn.addEventListener('click', onClick);
        return btn;
    }

    #bindKeyboard() {
        document.addEventListener('keydown', (e) => {
            if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
            if (e.key === 'ArrowLeft') { e.preventDefault(); this.#goToPage(this.#currentIndex - 1); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); this.#goToPage(this.#currentIndex + 1); }
        });
    }

    /**
     * Update the viewer with new filtered and sorted source_ids.
     * @param {string[]} sourceIds
     * @param {string[]} labels
     */
    update(sourceIds, labels) {
        this.#sourceIds = sourceIds;
        this.#labels = labels;
        this.#currentIndex = 0;
        this.#gridEl.style.setProperty('--columns', labels.length);
        this.#render();
    }

    /** @param {number} index */
    #goToPage(index) {
        if (index < 0 || index >= this.#sourceIds.length) return;
        this.#currentIndex = index;
        this.#render();
    }

    #render() {
        const total = this.#sourceIds.length;

        if (total === 0) {
            this.#gridEl.innerHTML = '';
            this.#paginationEl.style.display = 'none';
            this.#emptyEl.style.display = '';
            return;
        }

        this.#emptyEl.style.display = 'none';
        this.#paginationEl.style.display = '';

        this.#btnPrev.disabled = this.#currentIndex <= 0;
        this.#btnNext.disabled = this.#currentIndex >= total - 1;
        this.#pageInput.value = this.#currentIndex + 1;
        this.#pageInput.max = total;
        this.#pageTotal.textContent = total.toLocaleString();

        const sourceId = this.#sourceIds[this.#currentIndex];
        const entries = this.#dataLoader.getEntriesBySourceId(sourceId);
        const labelCount = entries?.size ?? 0;
        const allPresent = labelCount >= ALL_LABELS.length;
        const sharedTopic = this.#getSharedTopic(sourceId, entries);

        this.#gridEl.innerHTML = '';

        // Source-ID header spanning all columns
        const header = document.createElement('div');
        header.className = 'source-id-header';
        header.innerHTML = `
      <div class="source-id-meta">
        <span class="sid-label">source_id:</span>
        <span class="sid">${sourceId}</span>
        <span class="shared-topic-label">Тема:</span>
        <span class="shared-topic-value">${sharedTopic}</span>
      </div>
      <span class="completeness-badge ${allPresent ? 'all' : 'partial'}">${labelCount} / ${ALL_LABELS.length} джерел</span>
    `;
        this.#gridEl.appendChild(header);

        // Cards
        for (const label of this.#labels) {
            const entry = entries?.get(label) ?? null;
            this.#gridEl.appendChild(this.#createCard(label, entry, sourceId));
        }
    }

    /**
     * Create a single text card with rich metadata.
     * @param {string}      label
     * @param {object|null} entry
     * @param {string}      sourceId
     * @returns {HTMLElement}
     */
    #createCard(label, entry, sourceId) {
        const card = document.createElement('article');
        card.className = entry ? 'text-card' : 'text-card text-card--na';

        const header = document.createElement('div');
        header.className = 'card-header';

        // Top row: badge + domain
        const topRow = document.createElement('div');
        topRow.className = 'card-header-top';

        const badge = document.createElement('span');
        badge.className = 'label-badge';
        badge.dataset.label = label;
        badge.textContent = this.#formatLabelName(label);
        topRow.appendChild(badge);

        header.appendChild(topRow);

        // Metadata grid
        if (entry) {
            const metaGrid = document.createElement('div');
            metaGrid.className = 'card-meta-grid';

            const charCount = entry.text ? entry.text.length : 0;
            const sentenceCount = entry.text ? entry.text.split(/[.!?]+/).filter(s => s.trim()).length : 0;
            const avgWordLen = entry.text && entry.word_count > 0
                ? (entry.text.replace(/\s+/g, '').length / entry.word_count).toFixed(1)
                : '—';

            const metaItems = [
                { label: 'ID', value: entry.id },
                { label: 'Слів', value: entry.word_count.toLocaleString() },
                { label: 'Символів', value: charCount.toLocaleString() },
                { label: 'Речень', value: sentenceCount.toLocaleString() },
                { label: 'Сер. довж. слова', value: avgWordLen },
            ];

            for (const { label: metaLabel, value } of metaItems) {
                const item = document.createElement('span');
                item.className = 'meta-item';
                item.innerHTML = `<span class="meta-label">${metaLabel}:</span> <span class="meta-value">${value}</span>`;
                metaGrid.appendChild(item);
            }

            header.appendChild(metaGrid);
        }

        card.appendChild(header);

        // Body
        const body = document.createElement('div');
        body.className = 'card-body';

        if (entry) {
            const content = document.createElement('div');
            content.className = 'text-content';
            content.textContent = entry.text;
            body.appendChild(content);
        } else {
            const placeholder = document.createElement('div');
            placeholder.className = 'na-placeholder';
            placeholder.textContent = `Немає ${this.#formatLabelName(label)} для цього тексту`;
            body.appendChild(placeholder);
        }

        card.appendChild(body);
        return card;
    }

    /** @param {string} label @returns {string} */
    #formatLabelName(label) {
        const names = {
            human: 'Human',
            gemini_generation: 'Gemini Gen',
            gpt_generation: 'GPT Gen',
            gemini_paraphrase: 'Gemini Para',
            gemini_humanized: 'Gemini Hum',
        };
        return names[label] ?? label;
    }

    /**
     * Resolve one shared topic for the current source group.
     * Prefer the human raw title; fallback to the first sentence of human text.
     * @param {string} sourceId
     * @param {Map<string, object>|undefined} entries
     * @returns {string}
     */
    #getSharedTopic(sourceId, entries) {
        if (!entries || entries.size === 0) return '—';

        const title = this.#dataLoader.getTitleForSourceId(sourceId);
        if (title) return title;

        const humanEntry = entries.get('human');
        if (!humanEntry?.text) return '—';

        return this.#extractTopicFromText(humanEntry.text);
    }

    /**
     * Derive one compact topic string from the original human text.
     * Uses the first sentence as the most stable shared topic cue.
     * @param {string} text
     * @returns {string}
     */
    #extractTopicFromText(text) {
        const normalized = text.replace(/\s+/g, ' ').trim();
        if (!normalized) return '—';

        const firstSentence = normalized.match(/.+?[.!?](?=\s|$)/)?.[0] ?? normalized;
        const maxLength = 120;

        if (firstSentence.length <= maxLength) {
            return firstSentence;
        }

        return `${firstSentence.slice(0, maxLength).trimEnd()}…`;
    }
}
