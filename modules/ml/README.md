# AI Detection ML

Дослідження виявлення AI-згенерованих текстів українською мовою.
Порівнює класичні ML-підходи (TF-IDF + LinearSVC) з трансформерами (XLM-RoBERTa) на контрольованому датасеті.

## Датасет

**36,526 текстів** у `dataset_v7` після добивання останніх `8` residual near-duplicate `human` source-груп, знайдених `EXP_15` на `v6`.

| Клас | Кількість | Опис |
|------|-----------|------|
| `human` | 8,890 | Оригінальні людські тексти |
| `gemini_generation` | 8,890 | Згенеровані Gemini Flash |
| `gpt_generation` | 8,890 | Згенеровані GPT-4o mini |
| `gemini_paraphrase` | 8,890 | Перефразовані Gemini Flash |
| `gemini_humanized` | 966 | Humanized GPT-4o mini (найскладніший кейс) |

15 доменів: новини, медицина, есе, реферати тощо.

## Ключові результати

### Бінарна класифікація (TF-IDF + LinearSVC)

| Задача | F1 | ROC-AUC |
|--------|----|---------|
| Human vs Gemini generation | 0.9983 | 1.0000 |
| Human vs GPT generation | 0.9997 | 1.0000 |
| Human vs Gemini paraphrase | 0.9977 | 1.0000 |
| Human vs ALL AI | 0.9987 | 1.0000 |
| Human vs Gemini humanized (OOD) | 0.9305 | — |

### Висновки

- **LinearSVC = кращий класифікатор** — стабільний і швидкий, перевершує LogReg і RandomForest
- **Humanized тексти — найскладніший кейс**: F1 падає до ~0.93, ~8.6% текстів "проскочують"
- **Доменна стабільність**: розкид F1 лише 0.016 по 15 доменах
- **Короткі тексти**: F1 ≈ 0.989 навіть при 100 словах
- **Стилометрія не допомагає**: 11 стилометричних ознак дають F1 = 0.50 на humanized
- **Fingerprint між моделями**: Gemini vs GPT детектується з F1 = 0.9983
- **XLM-RoBERTa**: досліджується в exp_12 — чи перевершить TF-IDF на humanized текстах

## Dataset Notebooks

До початку основних експериментів має бути окремий dataset-блок:

| Ноутбук | Роль |
|---------|------|
| `DATASET 00` | Огляд еволюції датасету і причин переходу між версіями |
| `13` | Порівняння раннього й очищеного датасету (`v5` vs `v2`) |
| `14` | Аналіз зсуву Gemini між версіями датасету |
| `17` | Пряме порівняння `v7` vs `v8` після cleanup |
| `DATASET 01` | Службовий notebook для нормалізації і побудови `v8` |

## Структура експериментів

Людські назви експериментів тепер варто читати у форматі `00. ...`, `01. ...`.
Історичні notebook-файли з префіксом `EXP_` не перейменовуємо, щоб не ламати посилання й outputs.
Канонічний каталог: [`EXPERIMENT_INDEX.md`](/Users/maksymtkach/Documents/Projects/ai-detection/ml/EXPERIMENT_INDEX.md)

| Ноутбук | Що досліджується |
|---------|-----------------|
| `00` | Підготовка датасету, EDA |
| `01` | Human vs Gemini generation |
| `02` | Human vs GPT generation |
| `03` | Human vs Gemini paraphrase |
| `04` | Порівняння `01`-`03` |
| `05` | Cross-generator transfer |
| `06` | Domain holdout (15 доменів) |
| `07` | Human vs ALL AI, короткі тексти, generator fingerprint |
| `08` | Humanized тексти, OOD аналіз |
| `09` | Вплив артефактів форматування |
| `10` | Стилометрія vs TF-IDF |
| `11` | UMAP візуалізація embedding-простору |
| `12` | Transformer benchmark (Colab) |
| `15` | Leakage audit і перевірка shortcut-ів |
| `16` | Абляція нормалізації та шумових токенів (`min_df`) |
| `16B` | Аудит прихованих Unicode-символів і технічних артефактів |

## Структура репозиторію

У root залишаємо тільки робочі каталоги верхнього рівня:

| Шлях | Призначення |
|------|-------------|
| `config/` | runtime-конфіг і env-файли |
| `data/` | активні датасети та похідні split-и |
| `notebooks/` | dataset-notebooks + основні experiments + audit notebooks |
| `outputs/` | усі актуальні результати, графіки та summary по версіях |
| `scripts/` | bootstrap, генерація ноутбуків, утиліти |
| `src/` | спільний код і runtime config |
| `tools/` | допоміжні локальні інструменти |
| `archive/` | історичні датасети, старі summary та legacy-скрипти |

Логіка така:

- активні артефакти живуть тільки в `outputs/<version>/`
- активні дані живуть тільки в `data/`
- усе історичне або неактуальне переноситься в `archive/`

## Запуск

### Docker (рекомендовано для exp_00–exp_11)

```bash
cd /path/to/ml
docker compose up --build
```

Jupyter доступний на `http://localhost:8888`, токен: `ai-detection`.

Контейнер автоматично: готує директорії → активує `dataset_v7` → генерує `splits/v7` → запускає Jupyter.

### Google Colab (рекомендовано для exp_12)

exp_12 тренує XLM-RoBERTa (278M параметрів) — на T4 GPU займає ~20 хв, на CPU — години.

**Що завантажити на Google Drive:**
```
MyDrive/ai-detection/ml/
├── config/runtime.env
├── src/project_config.py
├── src/ml_utils.py
├── data/datasets/dataset_v7.jsonl
└── notebooks/EXP_12_TRANSFORMER_COLAB.ipynb
```

Перша клітинка ноутбука автоматично монтує Drive і налаштовує шляхи.
Runtime → Change runtime type → **T4 GPU**.

### Локально без Docker

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python3 scripts/select_dataset.py --dataset v7 --output-version v7 --summary-version v7
jupyter lab notebooks/
```

## Runtime config

`config/runtime.env` — активний датасет і шляхи артефактів:

```env
ML_DATASET_VERSION=v7
ML_DATASET_PATH=data/datasets/dataset_v7.jsonl
ML_OUTPUT_VERSION=v7
ML_OUTPUT_ROOT=outputs/v7
ML_RESULTS_DIR=outputs/v7/results
ML_PLOTS_DIR=outputs/v7/plots
ML_SPLIT_DIR=data/derived/splits/v7
ML_SUMMARY_DIR=outputs/v7/summary
```

Змінити вручну:
```bash
python3 scripts/select_dataset.py --dataset v7 --output-version v7 --summary-version v7
```

`select_dataset.py` тепер автоматично матеріалізує grouped split CSV для активного датасету. Окремо це можна зробити так:

```bash
python3 scripts/generate_splits.py --dataset v7
```

## Артефакти

| Тип | Шлях |
|-----|------|
| CSV splits | `data/derived/splits/v7/` |
| Метрики (JSON) | `outputs/v7/results/` |
| Додаткові CSV/benchmark outputs | `outputs/v7/results/` |
| Графіки | `outputs/v7/plots/` |
| Summary | `outputs/v7/summary/RESEARCH_SUMMARY.md` |
| Чекпоінти (exp_12) | `outputs/v7/results/checkpoints/exp12/` |

## Архів

`archive/` тепер призначений лише для неактивних матеріалів:

- `archive/datasets/raw/` і `archive/datasets/clean/` містять історичні сирі та проміжні датасети
- `archive/research/` містить попередні research summary та пов'язані plots
- `archive/scripts/` містить legacy-утиліти, які не входять в активний pipeline

Згенерувати summary після всіх експериментів:
```bash
python3 scripts/generate_summary.py --summary-version v7
```
