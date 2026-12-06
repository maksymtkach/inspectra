# РЕФЕРЕНС НОУТБУКІВ — Відповідність значень у роботі до джерел

> Цей файл прив'язує **кожне числове значення, таблицю і твердження** у `paper_refined.md`
> до конкретного ноутбука і комірки, де воно отримано.
>
> Структуровано за розділами роботи. Для кожного значення вказано:
> - Ноутбук (шлях відносно `research/notebooks/`)
> - Комірка (ID або опис)
> - CSV/JSON-файл (якщо значення збережено як артефакт)

---

## РОЗДІЛ 2 — Корпус і методологія

### 2.4.3. Таблиця 2.1 — Еволюція корпусу v1–v8 / Таблиця 2.2 — Розподіл класів

| Значення у роботі | Ноутбук | Комірка/джерело |
|-------------------|---------|-----------------|
| Загальний розмір корпусу: **36 526 текстів** | `2_eda/09_GENRE_CONFOUND_AUDIT.ipynb` або `4_transformers/21_TRANSFORMER_BASELINE.ipynb` | fit_rows + test_rows видно у NB21: total ≈ 36 526 |
| human: **8 890** текстів | `3_experiments/13_BINARY_TFIDF.ipynb` (exp01) | n_test=3558 → загальний розмір = 17 779 / 2 ≈ 8890 |
| gemini_generation: **8 890** | те саме | |
| gpt_generation: **8 890** | `3_experiments/14_BINARY_TFIDF_GPT.ipynb` (exp02) | |
| gemini_paraphrase: **8 890** | `3_experiments/15_BINARY_TFIDF_PARA.ipynb` (exp03) | |
| gemini_humanized: **966** | `4_transformers/22_TRANSFORMER_CROSS_MODEL.ipynb` (exp21) | CSV: `exp21_transformer_cross_model.csv`, стовпець n_ai для gemini_humanized=966 |
| Розбиття: **70 / 10 / 20 %** на рівні source_id | `3_experiments/13_BINARY_TFIDF.ipynb` | n_train=12444, n_val=1778, n_test=3558 у JSON exp01 |
| **37 тематичних доменів** (загальна кількість) | `2_eda/09_GENRE_CONFOUND_AUDIT.ipynb` | Заголовний коментар ноутбука |
| **15 доменів** ≥200 прикладів (для holdout) | `3_experiments/18_DOMAIN_HOLDOUT.ipynb` | Комірка фільтрації domains_large |

---

## РОЗДІЛ 3 — Результати

### 3.2.1. Таблиця 3.1 — Результати LinearSVC (F1 по 4 постановках)

| Значення у роботі | Ноутбук | Комірка | CSV-артефакт |
|-------------------|---------|---------|--------------|
| LinearSVC, vs Gemini-gen: **F1 = 0,9972** | `3_experiments/13_BINARY_TFIDF.ipynb` | output json | `exp01_human_vs_gemini_gen.json` |
| LinearSVC, vs GPT-gen: **F1 = 0,9994** | `3_experiments/14_BINARY_TFIDF_GPT.ipynb` | output json | `exp02_human_vs_gpt_gen.json` |
| LinearSVC, vs Gemini-para: **F1 = 0,9983** | `3_experiments/15_BINARY_TFIDF_PARA.ipynb` | output json | `exp03_human_vs_gemini_para.json` |
| LinearSVC, vs All AI: **F1 = 0,9978** | `3_experiments/16_RESULTS_SUMMARY.ipynb` | комірка `0e4d027d` (`f1_all_ai = _exp07[...]`) | `exp07_human_vs_all_ai_metrics.csv` |

**Примітка щодо LinearSVC_Combined** (вказано у примітці під табл. 3.1):
| LinearSVC_Combined, vs GPT-gen: **F1 = 0,9997** | NB16 | `79a4c6a7` | `best_per_experiment.csv` |
| LinearSVC_Combined, vs Gemini-para: **F1 = 0,9986** | NB16 | `79a4c6a7` | `best_per_experiment.csv` |

---

### 3.2.1. Таблиця 3.2 — Порівняння всіх класифікаторів

| Значення у роботі | Ноутбук | Комірка | CSV-артефакт |
|-------------------|---------|---------|--------------|
| RandomForest, vs Gemini-gen: **F1 = 0,9881** | `3_experiments/13_BINARY_TFIDF.ipynb` | output json | `exp01_human_vs_gemini_gen.json` |
| RandomForest, vs GPT-gen: **F1 = 0,9955** | `3_experiments/14_BINARY_TFIDF_GPT.ipynb` | | `exp02_human_vs_gpt_gen.json` |
| RandomForest, vs Gemini-para: **F1 = 0,9904** | `3_experiments/15_BINARY_TFIDF_PARA.ipynb` | | `exp03_human_vs_gemini_para.json` |
| XGBoost, vs Gemini-gen: **F1 = 0,9862** | NB13 | | `exp01_human_vs_gemini_gen.json` |
| XGBoost, vs GPT-gen: **F1 = 0,9955** | NB14 | | `exp02_human_vs_gpt_gen.json` |
| XGBoost, vs Gemini-para: **F1 = 0,9879** | NB15 | | `exp03_human_vs_gemini_para.json` |
| LogisticRegression, vs Gemini-gen: **F1 = 0,9932** | NB13 | | `exp01_human_vs_gemini_gen.json` |
| LogisticRegression, vs GPT-gen: **F1 = 0,9983** | NB14 | | `exp02_human_vs_gpt_gen.json` |
| LogisticRegression, vs Gemini-para: **F1 = 0,9949** | NB15 | | `exp03_human_vs_gemini_para.json` |
| LinearSVC, vs All AI: **F1 = 0,9978** | NB16 | `0e4d027d` | `exp07_human_vs_all_ai_metrics.csv` |
| LogisticRegression, vs All AI: **F1 = 0,9971** | NB16 | `0e4d027d` | `exp07_human_vs_all_ai_metrics.csv` |

**Примітка:** RandomForest і XGBoost NOT tested on "vs All AI" — це підтверджено у `exp07_human_vs_all_ai_metrics.csv` (тільки 2 рядки).

Зведена таблиця усіх метрик по класифікаторах: `exp07_summary.json`, агрегація у NB16, комірка `dfecdf7c` (pivot table).

---

### 3.2.2. XLM-RoBERTa: F1 = 0,9901

| Значення у роботі | Ноутбук | Комірка | Примітка |
|-------------------|---------|---------|----------|
| XLM-RoBERTa, human vs all AI: **F1 = 0,9901** | `4_transformers/21_TRANSFORMER_BASELINE.ipynb` | `YQt699vlJjPv` | Google Colab, Tesla T4 |
| Accuracy = 0,9849 | NB21 | `YQt699vlJjPv` | |
| Precision = 0,9805 | NB21 | `YQt699vlJjPv` | |
| Recall = 1,0000 | NB21 | `YQt699vlJjPv` | |
| ROC-AUC = 1,0000 | NB21 | `YQt699vlJjPv` | |

**Підтвердження у NB16:** `F1_XLMR = 0.9901 # NB21 cell 18` (hardcoded константа у `3_experiments/16_RESULTS_SUMMARY.ipynb`).

**Архітектура виведення:** sliding window (SLIDING_CHUNK=512, SLIDING_STRIDE=256), фінальний score = 0.7 × mean + 0.3 × max. Клас. ваги враховують нерівновагу 1:3 — визначено у NB21.

---

### 3.2.3. Таблиця 3.3 — Перенесення між генераторами (TF-IDF)

| Значення у роботі | Ноутбук | Комірка | Модель |
|-------------------|---------|---------|--------|
| GPT → Gemini: **F1 = 0,768** | `3_experiments/17_TRANSFER.ipynb` | `8661823f` (output) | LogisticRegression, поріг 0.5 |
| Gemini → GPT: **F1 = 0,996** | `3_experiments/17_TRANSFER.ipynb` | `8661823f` (output) | LogisticRegression, поріг 0.5 |
| GPT → Gemini-para: **F1 = 0,766** | NB17 | `8661823f` | LogisticRegression |
| Gemini → Gemini-para: **F1 = 0,994** | NB17 | `8661823f` | LogisticRegression |

**ROC-AUC для GPT→Gemini:** 0.9939 (NB17) — модель відрізняє класи, але низька Precision при дефолтному порозі.
**ROC-AUC для Gemini→GPT:** 0.9999 (NB17).

---

### 3.2.3. Таблиця 3.4 — Доменний холдаут (15 доменів)

| Значення у роботі | Ноутбук | Комірка |
|-------------------|---------|---------|
| **15 доменів** | `3_experiments/18_DOMAIN_HOLDOUT.ipynb` | комірка фільтрації domains_large |
| Мінімальне F1 = **0,977** | NB18 | `84db73ec` (sorted domain results) |
| Домен з min F1: **essay_ukr_language** | NB18 | `84db73ec` |
| Середнє F1 = **0,994** | NB18 | `e130fb63` (summary stats) |
| Максимальне F1 = **1,000** (3 домени) | NB18 | `84db73ec` |

**Модель у NB18:** LogisticRegression (не LinearSVC). Задача: human vs all AI (1:3 нерівновага).

> **УВАГА:** `exp11_genre_confound_audit.csv` (14 доменів, min F1=0.990, news_war)
> стосується ІНШОГО експерименту (NB09 — жанровий аудит всередині домену).
> Ці значення НЕ є джерелом Таблиці 3.4.

---

### 3.2.3. Перевірка стійкості «олюднених» текстів

| Значення у роботі | Ноутбук | Комірка | CSV-артефакт |
|-------------------|---------|---------|--------------|
| gemini_humanized, F1 = **0,8746** (RoBERTa) | `4_transformers/22_TRANSFORMER_CROSS_MODEL.ipynb` | — | `exp21_transformer_cross_model.csv` |
| Precision = 0,7772, Recall = 1,0000 | NB22 | — | `exp21_transformer_cross_model.csv` |
| n=**966** записів класу gemini_humanized | NB22 | — | `exp21_transformer_cross_model.csv`, стовпець n_ai |

---

### 3.2.4. Порівняння з GPTZero

| Значення у роботі | Ноутбук | Комірка | CSV-артефакт |
|-------------------|---------|---------|--------------|
| Тестовий набір: **48 текстів (24 пари)** | `3_experiments/25_BENCHMARK_VS_GPTZERO.ipynb` | — | `exp25_benchmark_summary.csv` |
| Наш ансамбль (opt thr=0.05): **F1 = 0,750** | NB25 | — | `exp25_benchmark_summary.csv` |
| GPTZero: **F1 = 0,667** | NB25 | — | `exp25_benchmark_summary.csv` |
| Наш AUC = **0,807**, 95% CI [0,67; 0,92] | `3_experiments/27_BOOTSTRAP_CI.ipynb` | — | `exp27_bootstrap_ci.csv` |
| GPTZero AUC = **0,854**, 95% CI [0,76; 0,94] | NB27 | — | `exp27_bootstrap_ci.csv` |

**Висновок у роботі:** CI перекриваються → статистично значущої різниці немає.

---

### 3.2.1. Стійкість на коротких текстах

| Значення у роботі | Ноутбук | CSV-артефакт |
|-------------------|---------|--------------|
| LinearSVC при 100 словах: **F1 = 0,9856** | NB16 (exp07 short text) | `exp07_short_text_robustness.csv` |
| LinearSVC при 200 словах: **F1 = 0,9943** | NB16 | `exp07_short_text_robustness.csv` |
| LinearSVC при 400 словах: **F1 = 0,9973** | NB16 | `exp07_short_text_robustness.csv` |
| LogReg при 100 словах: **F1 = 0,9751** | NB16 | `exp07_short_text_robustness.csv` |

---

### 3.3. Тестування

| Значення у роботі | Джерело |
|-------------------|---------|
| **134 юніт-тести** | Таблиця 3.5 у paper_refined.md: server=69, model=43, client=22 |
| Серверна частина: **69 тестів** (Jest 29) | `apps/server/__tests__/` — ml-service-adapter.test.ts (9 it), core-utils.test.ts (32 it), test-validator.test.ts (28 it) |
| Сервіс ML: **43 тести** (pytest) | `apps/model/tests/test_inference_api_pure.py` — 11 класів, 43 def test_ |
| Клієнтська частина: **22 тести** (Jest 30) | `apps/client/__tests__/utils.test.ts` — 22 it() |

---

## ВІДПОВІДНІСТЬ ЗНАЧЕНЬ В АНОТАЦІЇ

| Значення в анотації | Джерело | Примітка |
|--------------------|---------|----------|
| **36 526 текстів** | NB21 fit_rows+test_rows | |
| **5 класів** | Дизайн корпусу | |
| **37 доменів** | NB09 metadata | |
| **F1 = 0,9986** (Gemini) | NB15/NB16, LinearSVC_Combined, human vs gemini_paraphrase | ≠ 0.9972 (Gemini-gen) |
| **F1 = 0,9994** (GPT) | NB14/NB16, LinearSVC | `exp02_human_vs_gpt_gen.json` |
| **F1 = 0,9901** (RoBERTa) | NB21, cell `YQt699vlJjPv` | |
| **F1 ≥ 0,977** (доменний холдаут) | NB18, cell `84db73ec` | |

---

## ВІДПОВІДНІСТЬ ЗНАЧЕНЬ У ЗАГАЛЬНИХ ВИСНОВКАХ

| Значення у висновках | Джерело | Ноутбук |
|---------------------|---------|---------|
| F1 = 0,9994 (vs GPT) | `exp02_human_vs_gpt_gen.json` | NB14 / NB16 |
| F1 = 0,9978 (vs All AI) | `exp07_human_vs_all_ai_metrics.csv` | NB16 |
| F1 = 0,9901 (XLM-RoBERTa) | NB21, cell `YQt699vlJjPv` | |
| F1 = 0,768 (GPT→Gemini transfer) | NB17, cell `8661823f` | |
| F1 = 0,996 (Gemini→GPT transfer) | NB17, cell `8661823f` | |
| 15 доменних холдаутів | NB18 | |
| мінімальне F1 = 0,977 | NB18, cell `84db73ec` | |
| 134 юніт-тести | `apps/server/__tests__/` (69) + `apps/model/tests/` (43) + `apps/client/__tests__/` (22) | |

---

## КАРТА НОУТБУКІВ

| Ноутбук | Шлях | Що виробляє |
|---------|------|-------------|
| NB09 | `2_eda/09_GENRE_CONFOUND_AUDIT.ipynb` | exp11_genre_confound_audit.csv (14 доменів, within-domain audit) |
| NB13 | `3_experiments/13_BINARY_TFIDF.ipynb` | exp01_human_vs_gemini_gen.json |
| NB14 | `3_experiments/14_BINARY_TFIDF_GPT.ipynb` | exp02_human_vs_gpt_gen.json |
| NB15 | `3_experiments/15_BINARY_TFIDF_PARA.ipynb` | exp03_human_vs_gemini_para.json |
| NB16 | `3_experiments/16_RESULTS_SUMMARY.ipynb` | comparison_summary.csv, best_per_experiment.csv, exp07_* files |
| NB17 | `3_experiments/17_TRANSFER.ipynb` | cross-generator transfer values (F1=0.768 / 0.996) |
| NB18 | `3_experiments/18_DOMAIN_HOLDOUT.ipynb` | domain holdout (15 domains, min F1=0.977) |
| NB21 | `4_transformers/21_TRANSFORMER_BASELINE.ipynb` | XLM-RoBERTa F1=0.9901 |
| NB22 | `4_transformers/22_TRANSFORMER_CROSS_MODEL.ipynb` | exp21_transformer_cross_model.csv |
| NB25 | `3_experiments/25_BENCHMARK_VS_GPTZERO.ipynb` | exp25_benchmark_summary.csv |
| NB27 | `3_experiments/27_BOOTSTRAP_CI.ipynb` | exp27_bootstrap_ci.csv |

---

## НЕВИРІШЕНІ ПИТАННЯ

- [ ] **Table 3.3 у paper_refined.md** також містить рядки «GPT→Gemini-para: 0.766» і «Gemini→Gemini-para: 0.994» — перевірити, чи вони вже є у таблиці або потрібно додати.
- [ ] **XLM-RoBERTa при перенесенні (exp21):** значення 0.9847 (gpt/gemini-para) і 0.8746 (humanized) — це з NB22, не NB21. У тексті розділу 3.2.2 перевірити, чи є посилання на ці значення.
- [ ] Перевірити: у тексті розділу 3.2.3 вказано «F1 = 0,9965» в анотації для XLM-RoBERTa transfer — це значення не знайдено в жодному CSV. Ймовірно, помилкове; реальні значення: 0.9847 / 0.8746 (NB22).
