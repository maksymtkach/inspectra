# RUNBOOK

## Мета

Цей файл описує, як підняти проєкт з нуля, який ноутбук де запускати, у якому порядку їх проганяти, скільки це займає часу і де шукати результати.

Для людських назв експериментів використовуємо формат `00. ...`, `01. ...`.
Файли notebook лишаються з історичним префіксом `EXP_`.
Канонічний список: [`EXPERIMENT_INDEX.md`](/Users/maksymtkach/Documents/Projects/ai-detection/ml/EXPERIMENT_INDEX.md)

Проєкт зараз орієнтований на:

- активний датасет: `dataset_v7`
- активний output namespace: `outputs/v7`
- активні ноутбуки: `notebooks/EXP_00_...` до `notebooks/EXP_16_...`
- канонічний split protocol: `train / validation / test` по `source_id`

## Що потрібно

Мінімум:

- Python 3.10+ або Docker
- 8-16 GB RAM для локального запуску класичних ML ноутбуків
- стабільний інтернет лише якщо запускаєш `18_TRANSFORMER_BASELINE.ipynb` у Google Colab

Трансформерний експеримент ведеться через `18_TRANSFORMER_BASELINE.ipynb`; практично його краще запускати лише в Colab.

## Швидкий вибір середовища

Dataset notebooks:

- `DATASET_00_VERSIONING.ipynb`
- `03_DATASET_CLEANUP_COMPARISON.ipynb`
- `03_DATASET_CLEANUP_COMPARISON.ipynb`
- `05_FINAL_CLEANUP_COMPARISON.ipynb`

Локально або Docker:

- `02_DATASET_OVERVIEW.ipynb`
- `08_HUMAN_VS_GEMINI.ipynb`
- `09_HUMAN_VS_GPT.ipynb`
- `10_HUMAN_VS_PARAPHRASE.ipynb`
- `11_RESULTS_SUMMARY.ipynb`
- `12_TRANSFER.ipynb`
- `13_DOMAIN_HOLDOUT.ipynb`
- `14_ADDITIONAL_ANALYSIS.ipynb`
- `15_HUMANIZED_ROBUSTNESS.ipynb`
- `07_STRUCTURE_ARTIFACTS.ipynb`
- `16_STYLOMETRY.ipynb`
- `17_UMAP_VISUALIZATION.ipynb`
- `03_DATASET_CLEANUP_COMPARISON.ipynb`
- `06_LEAKAGE_AUDIT.ipynb`
- `04_UNICODE_AUDIT.ipynb`
- `04_UNICODE_AUDIT.ipynb`
- `05_FINAL_CLEANUP_COMPARISON.ipynb`

Google Colab GPU:

- `18_TRANSFORMER_BASELINE.ipynb`

## Варіант 1: локальний запуск з нуля

У корені репозиторію:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python3 scripts/generate_notebooks.py
python3 scripts/select_dataset.py --dataset v7 --output-version v7 --summary-version v7
jupyter lab notebooks/
```

Що роблять ці команди:

- створюють середовище
- встановлюють залежності
- перевіряють, що notebook set повний і валідний
- активують `dataset_v7` і шляхи `outputs/v7`
- відкривають Jupyter
- автоматично генерують grouped split CSV у `data/derived/splits/v7/`

Після цього обов'язково спочатку виконай `02_DATASET_OVERVIEW.ipynb`, але вже не для створення split CSV, а для EDA і базових графіків датасету.

## Варіант 2: Docker

У корені репозиторію:

```bash
docker compose up --build
```

Після старту:

- Jupyter буде на `http://localhost:8888`
- token: `ai-detection`

Docker зручний для всіх ноутбуків, крім трансформера. `18_TRANSFORMER_BASELINE.ipynb` краще запускати у Colab.

## Варіант 3: Google Colab для трансформера

У Google Drive завантаж:

```text
MyDrive/ai-detection/ml/
├── config/runtime.env
├── src/project_config.py
├── src/ml_utils.py
├── data/datasets/dataset_v7.jsonl
└── notebooks/18_TRANSFORMER_BASELINE.ipynb
```

Далі:

1. Відкрий `18_TRANSFORMER_BASELINE.ipynb` у Colab
2. Увімкни `Runtime -> Change runtime type -> T4 GPU`
3. Запускай notebook зверху вниз без пропусків

## Рекомендований порядок запуску

### Етап 0: dataset block

Спочатку йде не експериментальний, а dataset block:

1. `DATASET_00_VERSIONING.ipynb`
2. `03_DATASET_CLEANUP_COMPARISON.ipynb`
3. `03_DATASET_CLEANUP_COMPARISON.ipynb`
4. `05_FINAL_CLEANUP_COMPARISON.ipynb`

Навіщо:

- цей блок пояснює, чому існують різні версії датасету
- comparison notebooks показують різницю між версіями до основних ML-висновків

Після цього починається основний експериментальний блок.

### Етап 1: підготовка і базові парні задачі

Запускати в такому порядку:

1. `02_DATASET_OVERVIEW.ipynb`
2. `08_HUMAN_VS_GEMINI.ipynb`
3. `09_HUMAN_VS_GPT.ipynb`
4. `10_HUMAN_VS_PARAPHRASE.ipynb`
5. `11_RESULTS_SUMMARY.ipynb`

Навіщо:

- `EXP_00` перевіряє і перевідтворює split CSV та базовий EDA
- `EXP_00` додатково створює `validation` і `test` holdout-и для unseen текстів
- `EXP_01`-`EXP_03` створюють основні pairwise results
- `EXP_04` агрегує їх і без них не має сенсу

### Етап 2: узагальнення і робастність

Після цього:

6. `12_TRANSFER.ipynb`
7. `13_DOMAIN_HOLDOUT.ipynb`
8. `14_ADDITIONAL_ANALYSIS.ipynb`
9. `15_HUMANIZED_ROBUSTNESS.ipynb`
10. `07_STRUCTURE_ARTIFACTS.ipynb`
11. `16_STYLOMETRY.ipynb`
12. `17_UMAP_VISUALIZATION.ipynb`

### Етап 3: якість нового датасету

13. `03_DATASET_CLEANUP_COMPARISON.ipynb`
14. `06_LEAKAGE_AUDIT.ipynb`
15. `04_UNICODE_AUDIT.ipynb`

Цей ноутбук краще запускати після `EXP_00`, але практично зручно після основного ML блоку, коли вже є контекст результатів.

### Етап 4: трансформер

16. `18_TRANSFORMER_BASELINE.ipynb`

Його краще запускати окремо в Colab.

## Орієнтовний час

На локальній машині нормального рівня:

| Notebook | Де краще запускати | Час |
|---|---|---:|
| `EXP_00_DATA_PREPARATION` | local / Docker | 2-5 хв |
| `EXP_01_HUMAN_VS_GEMINI_GEN` | local / Docker | 3-6 хв |
| `EXP_02_HUMAN_VS_GPT_GEN` | local / Docker | 3-6 хв |
| `EXP_03_HUMAN_VS_GEMINI_PARA` | local / Docker | 3-6 хв |
| `EXP_04_COMPARISON` | local / Docker | 1-3 хв |
| `EXP_05_TRANSFER` | local / Docker | 3-8 хв |
| `EXP_06_DOMAIN_HOLDOUT` | local / Docker | 8-20 хв |
| `EXP_07_ADDITIONAL_ANALYSIS` | local / Docker | 6-15 хв |
| `EXP_08_HUMANIZED_ANALYSIS` | local / Docker | 2-5 хв |
| `EXP_09_LIST_ARTIFACTS` | local / Docker | 4-10 хв |
| `EXP_10_STYLOMETRIC` | local / Docker | 5-12 хв |
| `EXP_11_UMAP` | local / Docker | 5-15 хв |
| `EXP_13_V5_VS_V2_DATASET_QUALITY` | local / Docker | 8-20 хв |
| `EXP_15_LEAKAGE_AUDIT` | local / Docker | 4-10 хв |
| `EXP_16_NORMALIZATION_NOISE_ABLATION` | local / Docker | 4-10 хв |
| `EXP_12_TRANSFORMER_COLAB` | Colab T4 | 20-45 хв |

Сумарно:

- усе, крім трансформера: приблизно `45-110 хв`
- трансформер окремо: ще `20-45 хв`

## Як запускати без падіння по RAM

Не запускай усі ноутбуки паралельно. Для цього репо це майже гарантований шлях до OOM на MacBook.

Безпечний режим:

1. Запусти `02_DATASET_OVERVIEW.ipynb`
2. Далі запускай по одному notebook за раз
3. Після завершення кожного важкого notebook роби `Kernel -> Restart`
4. Тримай відкритим максимум один важкий notebook одночасно

Найважчі по RAM / CPU:

- `13_DOMAIN_HOLDOUT.ipynb`
- `14_ADDITIONAL_ANALYSIS.ipynb`
- `16_STYLOMETRY.ipynb`
- `17_UMAP_VISUALIZATION.ipynb`
- `03_DATASET_CLEANUP_COMPARISON.ipynb`

Окремо на Colab:

- `18_TRANSFORMER_BASELINE.ipynb`

Практичний low-RAM порядок для MacBook:

1. `02_DATASET_OVERVIEW.ipynb`
2. `08_HUMAN_VS_GEMINI.ipynb`
3. `09_HUMAN_VS_GPT.ipynb`
4. `10_HUMAN_VS_PARAPHRASE.ipynb`
5. `11_RESULTS_SUMMARY.ipynb`
6. `15_HUMANIZED_ROBUSTNESS.ipynb`
7. `12_TRANSFER.ipynb`
8. `07_STRUCTURE_ARTIFACTS.ipynb`
9. `16_STYLOMETRY.ipynb`
10. `13_DOMAIN_HOLDOUT.ipynb`
11. `14_ADDITIONAL_ANALYSIS.ipynb`
12. `17_UMAP_VISUALIZATION.ipynb`
13. `03_DATASET_CLEANUP_COMPARISON.ipynb`
14. `06_LEAKAGE_AUDIT.ipynb`
15. `04_UNICODE_AUDIT.ipynb`

Що не варто робити:

- не відкривати `EXP_06`, `EXP_07`, `EXP_11`, `EXP_13` одночасно
- не тримати попередні kernels живими після завершення notebook
- для Colab використовуй `18_TRANSFORMER_BASELINE.ipynb`

## Які результати мають з’явитися

Після `select_dataset.py --dataset v7 ...`:

- `data/derived/splits/v7/*.csv`

Після `EXP_00`:

- `outputs/v7/plots/exp00/*.png`

Після `EXP_01`-`EXP_03`:

- `outputs/v7/results/exp01_*.json`
- `outputs/v7/results/exp02_*.json`
- `outputs/v7/results/exp03_*.json`
- `outputs/v7/plots/exp01/*.png`
- `outputs/v7/plots/exp02/*.png`
- `outputs/v7/plots/exp03/*.png`

Після `EXP_04`:

- `outputs/v7/results/comparison_summary.csv`
- `outputs/v7/results/best_per_experiment.csv`
- `outputs/v7/plots/comparison/*.png`

Після `EXP_05`-`EXP_11`:

- відповідні `outputs/v7/plots/exp05` ... `exp11`
- у `EXP_07` також CSV/JSON в `outputs/v7/results/`

Після `EXP_12`:

- `outputs/v7/results/exp12_results.json`
- `outputs/v7/results/checkpoints/exp12/`
- `outputs/v7/plots/exp12/*.png`

Після `EXP_13`:

- `outputs/v7/results/exp13_v5_vs_v2_quality.json`
- `outputs/v7/plots/exp13/*.png`

Після `EXP_15`:

- `outputs/v7/results/exp15_leakage_audit_summary.json`
- `outputs/v7/results/exp15_leakage_audit_pairs.csv`
- `outputs/v7/results/exp15_leakage_audit_features.csv`

Після `EXP_16`:

- `outputs/v7/results/exp16_normalization_noise_ablation.csv`
- `outputs/v7/results/exp16_normalization_noise_ablation.json`

## Генерація фінального summary

Коли все прогнано:

```bash
python3 scripts/generate_summary.py --summary-version v7
```

Очікуваний результат:

- `outputs/v7/summary/RESEARCH_SUMMARY.md`
- `outputs/v7/summary/plots/*`

## Мінімальний практичний сценарій

Якщо треба швидко отримати головні результати без трансформера:

1. `EXP_00_DATA_PREPARATION`
2. `EXP_01_HUMAN_VS_GEMINI_GEN`
3. `EXP_02_HUMAN_VS_GPT_GEN`
4. `EXP_03_HUMAN_VS_GEMINI_PARA`
5. `EXP_04_COMPARISON`
6. `EXP_08_HUMANIZED_ANALYSIS`
7. `EXP_13_V5_VS_V2_DATASET_QUALITY`
8. `EXP_15_LEAKAGE_AUDIT`
9. `EXP_16_NORMALIZATION_NOISE_ABLATION`
10. `python3 scripts/generate_summary.py --summary-version v7`

## Якщо щось пішло не так

Перевірка notebook set:

```bash
python3 scripts/generate_notebooks.py
```

Повторна активація runtime:

```bash
python3 scripts/select_dataset.py --dataset v7 --output-version v7 --summary-version v7
```

Перевірка, який датасет зараз активний:

```bash
sed -n '1,20p' config/runtime.env
```

Якщо не вистачає пам’яті:

- запускай ноутбуки по одному
- закривай попередні kernels
- `EXP_11_UMAP` і `EXP_13_V5_VS_V2_DATASET_QUALITY` не тримай відкритими паралельно з важкими ноутбуками

Якщо не вистачає часу:

- `EXP_12_TRANSFORMER_COLAB` проганяй окремо в Colab
- спочатку проганяй тільки `EXP_00`, `EXP_01`-`EXP_04`, `EXP_08`, `EXP_13`, `EXP_15`, `EXP_16`
