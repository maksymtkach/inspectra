# Experiment Index

Канонічний порядок читання notebook-ів тепер відповідає новій структурі repo.

## 0. Data Pipeline

| ID | Назва | Файл |
|----|-------|------|
| `00` | Versioning | `notebooks/00_VERSIONING.ipynb` |
| `02` | Dataset Overview | `notebooks/02_DATASET_OVERVIEW.ipynb` |

## 1. Data Quality & Validation

| ID | Назва | Файл |
|----|-------|------|
| `03` | Dataset Cleanup Comparison | `notebooks/03_DATASET_CLEANUP_COMPARISON.ipynb` |
| `04` | Unicode Audit | `notebooks/04_UNICODE_AUDIT.ipynb` |
| `05` | Final Cleanup Comparison | `notebooks/05_FINAL_CLEANUP_COMPARISON.ipynb` |
| `06` | Leakage Audit | `notebooks/06_LEAKAGE_AUDIT.ipynb` |
| `07` | Structure Artifacts | `notebooks/07_STRUCTURE_ARTIFACTS.ipynb` |

## 2. Core Experiments

| ID | Назва | Файл |
|----|-------|------|
| `08` | Human vs Gemini | `notebooks/08_HUMAN_VS_GEMINI.ipynb` |
| `09` | Human vs GPT | `notebooks/09_HUMAN_VS_GPT.ipynb` |
| `10` | Human vs Paraphrase | `notebooks/10_HUMAN_VS_PARAPHRASE.ipynb` |
| `11` | Results Summary | `notebooks/11_RESULTS_SUMMARY.ipynb` |

## 3. Generalization & Robustness

| ID | Назва | Файл |
|----|-------|------|
| `12` | Transfer | `notebooks/12_TRANSFER.ipynb` |
| `13` | Domain Holdout | `notebooks/13_DOMAIN_HOLDOUT.ipynb` |
| `15` | Humanized Robustness | `notebooks/15_HUMANIZED_ROBUSTNESS.ipynb` |

## 4. Advanced Analysis

| ID | Назва | Файл |
|----|-------|------|
| `14` | Additional Analysis | `notebooks/14_ADDITIONAL_ANALYSIS.ipynb` |
| `16` | Stylometry | `notebooks/16_STYLOMETRY.ipynb` |
| `17` | UMAP Visualization | `notebooks/17_UMAP_VISUALIZATION.ipynb` |

## 5. Neural Baseline

| ID | Назва | Файл |
|----|-------|------|
| `18` | Transformer Baseline | `notebooks/18_TRANSFORMER_BASELINE.ipynb` |

## Notes

- `14_ADDITIONAL_ANALYSIS.ipynb` історично використовує `v7`, тому його краще читати як додатковий analysis block, а не як частину фінального `v8` pipeline.
- `18_TRANSFORMER_BASELINE.ipynb` є окремою Colab-oriented baseline-версією, а не центральним ноутбуком data pipeline.
