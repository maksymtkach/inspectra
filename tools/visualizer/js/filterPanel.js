/**
 * FilterPanel — renders source-label toggles and domain selector.
 *
 * Responsibilities:
 *   - Render interactive UI for choosing active sources & domain
 *   - Emit a custom 'filter-change' event when the selection changes
 */

/** @typedef {{ labels: string[], domain: string|null, searchQuery: string }} FilterState */

const LABEL_DISPLAY_NAMES = {
    human: 'Human',
    gemini_generation: 'Gemini Gen',
    gpt_generation: 'GPT Gen',
    gemini_paraphrase: 'Gemini Para',
    gemini_humanized: 'Gemini Hum',
};

export class FilterPanel {
    /** @type {HTMLElement} */
    #container;

    /** @type {Set<string>} */
    #activeLabels = new Set();

    /** @type {string|null} */
    #activeDomain = null;

    /** @type {string} */
    #searchQuery = '';

    /** @type {number|null} */
    #searchDebounceTimer = null;

    /** @type {HTMLElement} */
    #statsEl;

    /**
     * @param {HTMLElement} container  The .filter-panel element
     * @param {string[]}    labels    Available labels from data
     * @param {string[]}    domains   Available domains from data
     */
    constructor(container, labels, domains) {
        this.#container = container;
        this.#render(labels, domains);
    }

    /**
     * Build the filter panel DOM.
     * @param {string[]} labels
     * @param {string[]} domains
     */
    #render(labels, domains) {
        this.#container.innerHTML = '';

        // --- Source toggles ---
        const sourceGroup = this.#createGroup('Sources');

        const orderedLabels = [
            'human',
            'gemini_generation',
            'gpt_generation',
            'gemini_paraphrase',
            'gemini_humanized',
        ].filter(l => labels.includes(l));

        for (const label of orderedLabels) {
            const chip = document.createElement('label');
            chip.className = 'source-chip active';
            chip.dataset.label = label;

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = true;
            checkbox.addEventListener('change', () => this.#onToggleLabel(label, checkbox.checked, chip));

            const dot = document.createElement('span');
            dot.className = 'dot';

            chip.append(checkbox, dot, document.createTextNode(LABEL_DISPLAY_NAMES[label] ?? label));
            sourceGroup.appendChild(chip);

            this.#activeLabels.add(label);
        }

        this.#container.appendChild(sourceGroup);

        // --- Domain filter ---
        const domainGroup = this.#createGroup('Domain');

        const select = document.createElement('select');
        select.className = 'domain-select';
        select.id = 'domain-filter';

        const allOption = document.createElement('option');
        allOption.value = '';
        allOption.textContent = `All domains (${domains.length})`;
        select.appendChild(allOption);

        for (const domain of domains) {
            const option = document.createElement('option');
            option.value = domain;
            option.textContent = domain;
            select.appendChild(option);
        }

        select.addEventListener('change', () => {
            this.#activeDomain = select.value || null;
            this.#emitChange();
        });

        domainGroup.appendChild(select);
        this.#container.appendChild(domainGroup);

        // --- Text search ---
        const searchGroup = this.#createGroup('Пошук');

        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.className = 'search-input';
        searchInput.id = 'text-search';
        searchInput.placeholder = 'Шукати за словами...';
        searchInput.addEventListener('input', () => {
            clearTimeout(this.#searchDebounceTimer);
            this.#searchDebounceTimer = setTimeout(() => {
                this.#searchQuery = searchInput.value.trim();
                this.#emitChange();
            }, 300);
        });

        searchGroup.appendChild(searchInput);
        this.#container.appendChild(searchGroup);

        // --- Stats ---
        this.#statsEl = document.createElement('div');
        this.#statsEl.className = 'filter-stats';
        this.#container.appendChild(this.#statsEl);
    }

    /**
     * @param {string} title
     * @returns {HTMLElement}
     */
    #createGroup(title) {
        const group = document.createElement('div');
        group.className = 'filter-group';

        const label = document.createElement('span');
        label.className = 'filter-group-label';
        label.textContent = title;
        group.appendChild(label);

        return group;
    }

    /**
     * Handle toggling a label on/off.
     * @param {string}           label
     * @param {boolean}          checked
     * @param {HTMLLabelElement} chip
     */
    #onToggleLabel(label, checked, chip) {
        if (checked) {
            this.#activeLabels.add(label);
            chip.classList.add('active');
        } else {
            // Prevent deselecting all
            if (this.#activeLabels.size <= 1) {
                chip.querySelector('input').checked = true;
                return;
            }
            this.#activeLabels.delete(label);
            chip.classList.remove('active');
        }
        this.#emitChange();
    }

    /** Dispatch a custom event with current filter state. */
    #emitChange() {
        const event = new CustomEvent('filter-change', {
            detail: this.getState(),
            bubbles: true,
        });
        this.#container.dispatchEvent(event);
    }

    /**
     * Get the current filter state.
     * @returns {FilterState}
     */
    getState() {
        return {
            labels: [...this.#activeLabels],
            domain: this.#activeDomain,
            searchQuery: this.#searchQuery,
        };
    }

    /**
     * Update the stats display.
     * @param {number} filtered
     * @param {number} total
     */
    updateStats(filtered, total) {
        this.#statsEl.innerHTML = `<strong>${filtered.toLocaleString()}</strong> / ${total.toLocaleString()} texts`;
    }
}
