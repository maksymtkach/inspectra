/**
 * App — main orchestrator.
 *
 * Responsibilities:
 *   - Initialize DataLoader, FilterPanel, TextViewer
 *   - Coordinate filter changes → re-query filtered source_ids → update viewer
 *   - Manage loading state
 */

import { DataLoader } from "./dataLoader.js";
import { FilterPanel } from "./filterPanel.js";
import { TextViewer } from "./textViewer.js";

const DATASET_PATH = new URL(
  "../../data/datasets/dataset_v9.jsonl",
  import.meta.url,
).pathname;

class App {
  /** @type {DataLoader} */
  #dataLoader;
  /** @type {FilterPanel} */
  #filterPanel;
  /** @type {TextViewer} */
  #textViewer;

  async init() {
    const loadingEl = document.getElementById("loading");
    const loadingStatus = loadingEl.querySelector(".status");
    const mainContent = document.getElementById("main-content");

    try {
      // 1. Load data
      this.#dataLoader = new DataLoader();
      await this.#dataLoader.load(DATASET_PATH, (loaded, total) => {
        if (total) {
          const pct = Math.round((loaded / total) * 100);
          loadingStatus.textContent = `Loading dataset... ${pct}% (${loaded.toLocaleString()} / ${total.toLocaleString()} lines)`;
        }
      });

      loadingStatus.textContent = `Loaded ${this.#dataLoader.totalSourceIds.toLocaleString()} unique texts. Initializing...`;

      // 2. Init filter panel
      const filterEl = document.getElementById("filter-panel");
      this.#filterPanel = new FilterPanel(
        filterEl,
        this.#dataLoader.getLabels(),
        this.#dataLoader.getDomains(),
      );

      // 3. Init text viewer
      const paginationEl = document.getElementById("pagination");
      const gridEl = document.getElementById("comparison-grid");
      const emptyEl = document.getElementById("empty-state");
      this.#textViewer = new TextViewer(
        paginationEl,
        gridEl,
        emptyEl,
        this.#dataLoader,
      );

      // 4. Listen for filter changes
      filterEl.addEventListener("filter-change", (e) => {
        this.#applyFilters(e.detail);
      });

      // 5. Initial render
      const initialState = this.#filterPanel.getState();
      this.#applyFilters(initialState);

      // 6. Show content
      loadingEl.classList.add("hidden");
      mainContent.style.display = "";
    } catch (err) {
      loadingStatus.textContent = `Error: ${err.message}`;
      console.error(err);
    }
  }

  /**
   * Apply filters and update the viewer.
   * @param {{ labels: string[], domain: string|null }} filterState
   */
  #applyFilters(filterState) {
    const { labels, domain } = filterState;
    const filtered = this.#dataLoader.getFilteredSourceIds({ labels, domain });

    this.#filterPanel.updateStats(
      filtered.length,
      this.#dataLoader.totalSourceIds,
    );
    this.#textViewer.update(filtered, labels);
  }
}

// Boot
const app = new App();
app.init();
