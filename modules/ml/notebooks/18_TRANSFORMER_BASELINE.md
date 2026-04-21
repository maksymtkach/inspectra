# 18: Трансформерна модель XLM-RoBERTa — human vs all AI

## 1. Вступ

Мета цього ноутбука — навчити XLM-RoBERTa-base на задачі **human vs all AI**: модель повинна відрізняти людські тексти від усіх відомих AI-класів одночасно (gemini_generation, gpt_generation, gemini_paraphrase, gemini_humanized).

Попередня версія (transformer_baseline) навчалась лише на `human vs gemini_generation` і через це давала ~0% AI для GPT і перефразованих текстів. Ця версія виправляє цю проблему.

Ключові відмінності від попереднього ноутбука:
- **Позитивний клас** = всі 4 AI-класи (gemini_generation, gpt_generation, gemini_paraphrase, gemini_humanized)
- **Дисбаланс класів** — AI-зразків ~3× більше ніж human → використовуємо зважену функцію втрат
- **Оцінювання** по кожному AI-класу окремо на тест-сеті

Модель зберігається у `outputs/v8/results/transformer_all_ai/final_model/`.

Запускати у Google Colab з GPU (T4 або краще). Очікувана структура Google Drive:

```text
MyDrive/ai-detector/
  data/
    datasets/dataset_v8.jsonl
    derived/splits/v8/split_manifest.csv
  outputs/v8/
```


```python
from google.colab import drive
drive.mount('/content/drive')
```

    Mounted at /content/drive



```python
import os
import subprocess
import sys
from pathlib import Path

INSTALL_MARKER = Path('/content/.transformer_baseline_deps_installed')

DEPENDENCIES = [
    'numpy==1.26.4',
    'pandas==2.2.2',
    'scipy==1.13.1',
    'scikit-learn==1.5.2',
    'matplotlib==3.9.2',
    'seaborn==0.13.2',
    'transformers==4.44.2',
    'datasets==2.21.0',
    'accelerate==0.33.0',
]

if not INSTALL_MARKER.exists():
    subprocess.run(
        [
            sys.executable,
            '-m',
            'pip',
            'install',
            '-q',
            '--upgrade',
            '--force-reinstall',
            '--no-cache-dir',
            *DEPENDENCIES,
        ],
        check=True,
    )
    INSTALL_MARKER.write_text('ok', encoding='utf-8')
    print('Залежності встановлено. Runtime буде перезапущено; після цього запустіть notebook з початку.')
    os.kill(os.getpid(), 9)

print('Залежності вже встановлено для цього Colab runtime.')
```

    Залежності вже встановлено для цього Colab runtime.



```python
import json
import os
import random
import re
import shutil
import unicodedata
import warnings
from inspect import signature
from pathlib import Path

os.environ['TOKENIZERS_PARALLELISM'] = 'false'
os.environ['CUBLAS_WORKSPACE_CONFIG'] = ':4096:8'

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
import torch
import datasets as hf_datasets

from sklearn.metrics import (
    accuracy_score,
    classification_report,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GroupShuffleSplit
from transformers import (
    AutoConfig,
    AutoModelForSequenceClassification,
    AutoTokenizer,
    EarlyStoppingCallback,
    Trainer,
    TrainerCallback,
    TrainingArguments,
)

RANDOM_SEED = 42


def fix_seed(seed: int = RANDOM_SEED) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    torch.backends.cudnn.benchmark = False
    torch.backends.cudnn.deterministic = True
    try:
        torch.use_deterministic_algorithms(True, warn_only=True)
    except TypeError:
        torch.use_deterministic_algorithms(True)


fix_seed(RANDOM_SEED)

DEVICE = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
DEVICE_NAME = torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU'
if DEVICE.type == 'cpu':
    warnings.warn(
        'GPU не знайдено. Навчання на CPU буде дуже повільним; для Colab рекомендовано T4 GPU.',
        RuntimeWarning,
    )

MODEL_NAME = 'xlm-roberta-base'
DATASET_VERSION = 'v8'
MAX_LENGTH = 512
BATCH_SIZE = 8 if DEVICE.type == 'cuda' else 2
GRAD_ACCUM = 4
LR = 2e-5
EPOCHS = 3
WARMUP_RATIO = 0.1
WEIGHT_DECAY = 0.01
VAL_SIZE = 0.1
TEST_SIZE = 0.2

LABEL_ALIASES = {
    'human': 'human',
    'ai_gemini': 'gemini_generation',
    'ai_gpt': 'gpt_generation',
    'ai_paraphrase': 'gemini_paraphrase',
    'ai_humanized': 'gemini_humanized',
}
LABEL2ID = {'human': 0, 'ai': 1}
ID2LABEL = {0: 'human', 1: 'ai'}

sns.set_theme(style='whitegrid')
plt.rcParams.update({
    'figure.dpi': 120,
    'axes.spines.top': False,
    'axes.spines.right': False,
    'font.size': 11,
})

print(f'Пристрій: {DEVICE_NAME}')
```

    Пристрій: Tesla T4



```python
try:
    from google.colab import drive
    drive.mount('/content/drive')
    DRIVE_ROOT = Path('/content/drive/MyDrive/ai-detector')
except ImportError:
    warnings.warn(
        'Середовище Google Colab не виявлено. Використовуються локальні шляхи від кореня репозиторію.',
        RuntimeWarning,
    )
    current_dir = Path.cwd().resolve()
    REPO_ROOT = current_dir.parent if current_dir.name == 'notebooks' else current_dir
    DRIVE_ROOT = REPO_ROOT

DATASET_PATH = DRIVE_ROOT / f'data/datasets/dataset_{DATASET_VERSION}.jsonl'
SPLIT_MANIFEST_PATH = DRIVE_ROOT / f'data/derived/splits/{DATASET_VERSION}/split_manifest.csv'
OUTPUT_ROOT = DRIVE_ROOT / f'outputs/{DATASET_VERSION}'

# Нова директорія: transformer_all_ai (замість transformer_baseline)
EXPERIMENT_NAME = 'transformer_all_ai'
RESULTS_DIR = OUTPUT_ROOT / 'results' / EXPERIMENT_NAME
PLOT_DIR = OUTPUT_ROOT / 'plots' / EXPERIMENT_NAME
TMP_DIR = Path(f'/content/tmp_{EXPERIMENT_NAME}') if Path('/content').exists() else OUTPUT_ROOT / f'tmp_{EXPERIMENT_NAME}'
CKPT_DIR = RESULTS_DIR / 'checkpoints'
FINAL_MODEL_DIR = RESULTS_DIR / 'final_model'

for directory in [RESULTS_DIR, PLOT_DIR, TMP_DIR, CKPT_DIR, FINAL_MODEL_DIR]:
    directory.mkdir(parents=True, exist_ok=True)

if not DATASET_PATH.exists():
    raise FileNotFoundError(
        f'Набір даних не знайдено: {DATASET_PATH}. '
        'Перевірте, що файл dataset_v8.jsonl розміщено у data/datasets.'
    )

print(f'RESULTS_DIR: {RESULTS_DIR}')
print(f'FINAL_MODEL_DIR: {FINAL_MODEL_DIR}')
```

    Drive already mounted at /content/drive; to attempt to forcibly remount, call drive.mount("/content/drive", force_remount=True).
    RESULTS_DIR: /content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai
    FINAL_MODEL_DIR: /content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/final_model


## 2. Завантаження даних

Зчитується dataset_v8.jsonl. До модельної підвибірки входять усі 5 класів: human і чотири AI-класи (gemini_generation, gpt_generation, gemini_paraphrase, gemini_humanized).

Бінарна мітка: human → 0, будь-який AI → 1.

Через те, що людських текстів ~8 890 і AI-текстів ~27 636 (усі 4 класи), виникає дисбаланс ~1:3. Він компенсується зваженою функцією втрат у секції 5.


```python
def normalize_dataset_schema(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    if 'source_id' not in out.columns and 'sourceId' in out.columns:
        out['source_id'] = out['sourceId']
    if 'label' not in out.columns and 'dataset_label' in out.columns:
        out['label'] = out['dataset_label'].map(LABEL_ALIASES).fillna(out['dataset_label'])
    if 'label' in out.columns:
        out['label'] = out['label'].replace(LABEL_ALIASES)
    if 'word_count' not in out.columns:
        out['word_count'] = out['text'].fillna('').astype(str).str.split().str.len()
    required_columns = ['id', 'source_id', 'text', 'label', 'domain', 'word_count']
    missing_columns = [c for c in required_columns if c not in out.columns]
    if missing_columns:
        raise ValueError(f'Після нормалізації відсутні обов\'язкові поля: {missing_columns}')
    return out


def load_jsonl(path: Path) -> pd.DataFrame:
    records = []
    with path.open('r', encoding='utf-8') as file:
        for line in file:
            line = line.strip()
            if line:
                records.append(json.loads(line))
    return normalize_dataset_schema(pd.DataFrame(records))


df_all = load_jsonl(DATASET_PATH)

# Всі AI-класи — позитивний клас
POSITIVE_LABELS = ['gemini_generation', 'gpt_generation', 'gemini_paraphrase', 'gemini_humanized']
ALL_LABELS = ['human'] + POSITIVE_LABELS

df_model_pool = df_all[df_all['label'].isin(ALL_LABELS)].copy()
df_model_pool['binary_label'] = df_model_pool['label'].isin(POSITIVE_LABELS).astype(int)

# Розподіл класів
label_counts = df_model_pool['label'].value_counts()
binary_counts = df_model_pool['binary_label'].value_counts()

summary_counts = pd.DataFrame({
    'клас': list(label_counts.index) + ['── human (binary=0)', '── ai (binary=1)'],
    'кількість': list(label_counts.values) + [binary_counts.get(0, 0), binary_counts.get(1, 0)],
})
print(f'Усього: {len(df_model_pool)} рядків')
print(f'Дисбаланс: 1 : {binary_counts.get(1, 0) / binary_counts.get(0, 1):.2f} (human : ai)')
summary_counts
```

    Усього: 36526 рядків
    Дисбаланс: 1 : 3.11 (human : ai)






  <div id="df-71f27cc2-e0f0-4c48-906a-74b6a6ccac3f" class="colab-df-container">
    <div>
<style scoped>
    .dataframe tbody tr th:only-of-type {
        vertical-align: middle;
    }

    .dataframe tbody tr th {
        vertical-align: top;
    }

    .dataframe thead th {
        text-align: right;
    }
</style>
<table border="1" class="dataframe">
  <thead>
    <tr style="text-align: right;">
      <th></th>
      <th>клас</th>
      <th>кількість</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>0</th>
      <td>human</td>
      <td>8890</td>
    </tr>
    <tr>
      <th>1</th>
      <td>gpt_generation</td>
      <td>8890</td>
    </tr>
    <tr>
      <th>2</th>
      <td>gemini_generation</td>
      <td>8890</td>
    </tr>
    <tr>
      <th>3</th>
      <td>gemini_paraphrase</td>
      <td>8890</td>
    </tr>
    <tr>
      <th>4</th>
      <td>gemini_humanized</td>
      <td>966</td>
    </tr>
    <tr>
      <th>5</th>
      <td>── human (binary=0)</td>
      <td>8890</td>
    </tr>
    <tr>
      <th>6</th>
      <td>── ai (binary=1)</td>
      <td>27636</td>
    </tr>
  </tbody>
</table>
</div>
    <div class="colab-df-buttons">

  <div class="colab-df-container">
    <button class="colab-df-convert" onclick="convertToInteractive('df-71f27cc2-e0f0-4c48-906a-74b6a6ccac3f')"
            title="Convert this dataframe to an interactive table."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960">
    <path d="M120-120v-720h720v720H120Zm60-500h600v-160H180v160Zm220 220h160v-160H400v160Zm0 220h160v-160H400v160ZM180-400h160v-160H180v160Zm440 0h160v-160H620v160ZM180-180h160v-160H180v160Zm440 0h160v-160H620v160Z"/>
  </svg>
    </button>

  <style>
    .colab-df-container {
      display:flex;
      gap: 12px;
    }

    .colab-df-convert {
      background-color: #E8F0FE;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: none;
      fill: #1967D2;
      height: 32px;
      padding: 0 0 0 0;
      width: 32px;
    }

    .colab-df-convert:hover {
      background-color: #E2EBFA;
      box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
      fill: #174EA6;
    }

    .colab-df-buttons div {
      margin-bottom: 4px;
    }

    [theme=dark] .colab-df-convert {
      background-color: #3B4455;
      fill: #D2E3FC;
    }

    [theme=dark] .colab-df-convert:hover {
      background-color: #434B5C;
      box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
      filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
      fill: #FFFFFF;
    }
  </style>

    <script>
      const buttonEl =
        document.querySelector('#df-71f27cc2-e0f0-4c48-906a-74b6a6ccac3f button.colab-df-convert');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      async function convertToInteractive(key) {
        const element = document.querySelector('#df-71f27cc2-e0f0-4c48-906a-74b6a6ccac3f');
        const dataTable =
          await google.colab.kernel.invokeFunction('convertToInteractive',
                                                    [key], {});
        if (!dataTable) return;

        const docLinkHtml = 'Like what you see? Visit the ' +
          '<a target="_blank" href=https://colab.research.google.com/notebooks/data_table.ipynb>data table notebook</a>'
          + ' to learn more about interactive tables.';
        element.innerHTML = '';
        dataTable['output_type'] = 'display_data';
        await google.colab.output.renderOutput(dataTable, element);
        const docLink = document.createElement('div');
        docLink.innerHTML = docLinkHtml;
        element.appendChild(docLink);
      }
    </script>
  </div>


  <div id="id_5cff53d9-13a8-49a1-92cc-f7fae7d9d0d4">
    <style>
      .colab-df-generate {
        background-color: #E8F0FE;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        display: none;
        fill: #1967D2;
        height: 32px;
        padding: 0 0 0 0;
        width: 32px;
      }

      .colab-df-generate:hover {
        background-color: #E2EBFA;
        box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
        fill: #174EA6;
      }

      [theme=dark] .colab-df-generate {
        background-color: #3B4455;
        fill: #D2E3FC;
      }

      [theme=dark] .colab-df-generate:hover {
        background-color: #434B5C;
        box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
        filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
        fill: #FFFFFF;
      }
    </style>
    <button class="colab-df-generate" onclick="generateWithVariable('summary_counts')"
            title="Generate code using this dataframe."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px"viewBox="0 0 24 24"
       width="24px">
    <path d="M7,19H8.4L18.45,9,17,7.55,7,17.6ZM5,21V16.75L18.45,3.32a2,2,0,0,1,2.83,0l1.4,1.43a1.91,1.91,0,0,1,.58,1.4,1.91,1.91,0,0,1-.58,1.4L9.25,21ZM18.45,9,17,7.55Zm-12,3A5.31,5.31,0,0,0,4.9,8.1,5.31,5.31,0,0,0,1,6.5,5.31,5.31,0,0,0,4.9,4.9,5.31,5.31,0,0,0,6.5,1,5.31,5.31,0,0,0,8.1,4.9,5.31,5.31,0,0,0,12,6.5,5.46,5.46,0,0,0,6.5,12Z"/>
  </svg>
    </button>
    <script>
      (() => {
      const buttonEl =
        document.querySelector('#id_5cff53d9-13a8-49a1-92cc-f7fae7d9d0d4 button.colab-df-generate');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      buttonEl.onclick = () => {
        google.colab.notebook.generateWithVariable('summary_counts');
      }
      })();
    </script>
  </div>

    </div>
  </div>




## 3. Формування train/val/test

Основним джерелом розбиття є канонічний split_manifest.csv. Це забезпечує однакові train/val/test частини з іншими експериментами дипломної роботи.

Якщо маніфест відсутній, використовується резервне груповане розбиття за source_id. У цьому випадку виводиться попередження, оскільки результати можуть не збігатися з канонічними локальними експериментами.



```python
def grouped_train_test_split(
    df: pd.DataFrame,
    group_col: str = 'source_id',
    test_size: float = 0.2,
    random_state: int = RANDOM_SEED,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    splitter = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=random_state)
    train_idx, test_idx = next(splitter.split(df, groups=df[group_col].values))
    train_df = df.iloc[train_idx].reset_index(drop=True)
    test_df = df.iloc[test_idx].reset_index(drop=True)
    overlap = set(train_df[group_col]) & set(test_df[group_col])
    if overlap:
        raise ValueError(f'Виявлено протікання між частинами: {len(overlap)} спільних source_id')
    return train_df, test_df


def grouped_train_val_test_split(
    df: pd.DataFrame,
    group_col: str = 'source_id',
    val_size: float = VAL_SIZE,
    test_size: float = TEST_SIZE,
    random_state: int = RANDOM_SEED,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    train_df, holdout_df = grouped_train_test_split(
        df=df,
        group_col=group_col,
        test_size=val_size + test_size,
        random_state=random_state,
    )
    relative_test_size = test_size / (val_size + test_size)
    val_df, test_df = grouped_train_test_split(
        df=holdout_df,
        group_col=group_col,
        test_size=relative_test_size,
        random_state=random_state + 1,
    )
    return train_df, val_df, test_df


def build_canonical_split(pool: pd.DataFrame, manifest_path: Path) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, str]:
    if manifest_path.exists():
        manifest = pd.read_csv(manifest_path, usecols=['id', 'source_id', 'split'])
        manifest['id'] = manifest['id'].astype(str)
        pool = pool.copy()
        pool['id'] = pool['id'].astype(str)

        manifest_pool = manifest[manifest['id'].isin(set(pool['id']))].copy()
        if len(manifest_pool) != len(pool):
            raise ValueError(
                f'Маніфест покриває {len(manifest_pool)} рядків із {len(pool)}. '
                'Перевірте відповідність split_manifest.csv набору даних dataset_v8.jsonl.'
            )

        pool = pool.merge(manifest_pool[['id', 'split']], on='id', how='inner')
        train_df = pool[pool['split'] == 'train'].drop(columns='split').reset_index(drop=True)
        val_df = pool[pool['split'] == 'validation'].drop(columns='split').reset_index(drop=True)
        test_df = pool[pool['split'] == 'test'].drop(columns='split').reset_index(drop=True)
        strategy = 'canonical_manifest'
    else:
        warnings.warn(
            f'Маніфест розбиття не знайдено: {manifest_path}. '
            'Застосовано резервне груповане розбиття за source_id.',
            RuntimeWarning,
        )
        train_df, val_df, test_df = grouped_train_val_test_split(pool)
        strategy = 'group_shuffle_split_fallback'

    source_sets = {
        'train': set(train_df['source_id']),
        'validation': set(val_df['source_id']),
        'test': set(test_df['source_id']),
    }
    if source_sets['train'] & source_sets['validation']:
        raise ValueError('Виявлено протікання між train і validation.')
    if source_sets['train'] & source_sets['test']:
        raise ValueError('Виявлено протікання між train і test.')
    if source_sets['validation'] & source_sets['test']:
        raise ValueError('Виявлено протікання між validation і test.')

    return train_df, val_df, test_df, strategy


df_train, df_val, df_test, split_strategy = build_canonical_split(df_model_pool, SPLIT_MANIFEST_PATH)

split_summary = pd.DataFrame([
    {'частина': 'train', 'кількість': len(df_train), 'human': int((df_train['binary_label'] == 0).sum()), 'ai': int((df_train['binary_label'] == 1).sum())},
    {'частина': 'validation', 'кількість': len(df_val), 'human': int((df_val['binary_label'] == 0).sum()), 'ai': int((df_val['binary_label'] == 1).sum())},
    {'частина': 'test', 'кількість': len(df_test), 'human': int((df_test['binary_label'] == 0).sum()), 'ai': int((df_test['binary_label'] == 1).sum())},
])
split_summary

```





  <div id="df-90e02601-1395-4a4d-aefe-26a51dc4b162" class="colab-df-container">
    <div>
<style scoped>
    .dataframe tbody tr th:only-of-type {
        vertical-align: middle;
    }

    .dataframe tbody tr th {
        vertical-align: top;
    }

    .dataframe thead th {
        text-align: right;
    }
</style>
<table border="1" class="dataframe">
  <thead>
    <tr style="text-align: right;">
      <th></th>
      <th>частина</th>
      <th>кількість</th>
      <th>human</th>
      <th>ai</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>0</th>
      <td>train</td>
      <td>25589</td>
      <td>6223</td>
      <td>19366</td>
    </tr>
    <tr>
      <th>1</th>
      <td>validation</td>
      <td>3660</td>
      <td>890</td>
      <td>2770</td>
    </tr>
    <tr>
      <th>2</th>
      <td>test</td>
      <td>7277</td>
      <td>1777</td>
      <td>5500</td>
    </tr>
  </tbody>
</table>
</div>
    <div class="colab-df-buttons">

  <div class="colab-df-container">
    <button class="colab-df-convert" onclick="convertToInteractive('df-90e02601-1395-4a4d-aefe-26a51dc4b162')"
            title="Convert this dataframe to an interactive table."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960">
    <path d="M120-120v-720h720v720H120Zm60-500h600v-160H180v160Zm220 220h160v-160H400v160Zm0 220h160v-160H400v160ZM180-400h160v-160H180v160Zm440 0h160v-160H620v160ZM180-180h160v-160H180v160Zm440 0h160v-160H620v160Z"/>
  </svg>
    </button>

  <style>
    .colab-df-container {
      display:flex;
      gap: 12px;
    }

    .colab-df-convert {
      background-color: #E8F0FE;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: none;
      fill: #1967D2;
      height: 32px;
      padding: 0 0 0 0;
      width: 32px;
    }

    .colab-df-convert:hover {
      background-color: #E2EBFA;
      box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
      fill: #174EA6;
    }

    .colab-df-buttons div {
      margin-bottom: 4px;
    }

    [theme=dark] .colab-df-convert {
      background-color: #3B4455;
      fill: #D2E3FC;
    }

    [theme=dark] .colab-df-convert:hover {
      background-color: #434B5C;
      box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
      filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
      fill: #FFFFFF;
    }
  </style>

    <script>
      const buttonEl =
        document.querySelector('#df-90e02601-1395-4a4d-aefe-26a51dc4b162 button.colab-df-convert');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      async function convertToInteractive(key) {
        const element = document.querySelector('#df-90e02601-1395-4a4d-aefe-26a51dc4b162');
        const dataTable =
          await google.colab.kernel.invokeFunction('convertToInteractive',
                                                    [key], {});
        if (!dataTable) return;

        const docLinkHtml = 'Like what you see? Visit the ' +
          '<a target="_blank" href=https://colab.research.google.com/notebooks/data_table.ipynb>data table notebook</a>'
          + ' to learn more about interactive tables.';
        element.innerHTML = '';
        dataTable['output_type'] = 'display_data';
        await google.colab.output.renderOutput(dataTable, element);
        const docLink = document.createElement('div');
        docLink.innerHTML = docLinkHtml;
        element.appendChild(docLink);
      }
    </script>
  </div>


  <div id="id_b01d23d9-6ea3-4243-a3dc-6c19243b34dd">
    <style>
      .colab-df-generate {
        background-color: #E8F0FE;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        display: none;
        fill: #1967D2;
        height: 32px;
        padding: 0 0 0 0;
        width: 32px;
      }

      .colab-df-generate:hover {
        background-color: #E2EBFA;
        box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
        fill: #174EA6;
      }

      [theme=dark] .colab-df-generate {
        background-color: #3B4455;
        fill: #D2E3FC;
      }

      [theme=dark] .colab-df-generate:hover {
        background-color: #434B5C;
        box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
        filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
        fill: #FFFFFF;
      }
    </style>
    <button class="colab-df-generate" onclick="generateWithVariable('split_summary')"
            title="Generate code using this dataframe."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px"viewBox="0 0 24 24"
       width="24px">
    <path d="M7,19H8.4L18.45,9,17,7.55,7,17.6ZM5,21V16.75L18.45,3.32a2,2,0,0,1,2.83,0l1.4,1.43a1.91,1.91,0,0,1,.58,1.4,1.91,1.91,0,0,1-.58,1.4L9.25,21ZM18.45,9,17,7.55Zm-12,3A5.31,5.31,0,0,0,4.9,8.1,5.31,5.31,0,0,0,1,6.5,5.31,5.31,0,0,0,4.9,4.9,5.31,5.31,0,0,0,6.5,1,5.31,5.31,0,0,0,8.1,4.9,5.31,5.31,0,0,0,12,6.5,5.46,5.46,0,0,0,6.5,12Z"/>
  </svg>
    </button>
    <script>
      (() => {
      const buttonEl =
        document.querySelector('#id_b01d23d9-6ea3-4243-a3dc-6c19243b34dd button.colab-df-generate');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      buttonEl.onclick = () => {
        google.colab.notebook.generateWithVariable('split_summary');
      }
      })();
    </script>
  </div>

    </div>
  </div>




## 4. Токенізація

Тексти перетворюються у вхідний формат XLM-RoBERTa. Встановлено MAX_LENGTH = 512, щоб зменшити втрату інформації порівняно з обмеженням 256 токенів і водночас зберегти можливість навчання на T4 GPU.

Обрізання залишається суттєвим: середня довжина текстів перевищує доступне вікно моделі. Модель бачить лише перші 512 токенів. Це обмеження враховується при інтерпретації результатів, оскільки частина стилістичних або змістових ознак може бути розташована далі в тексті.



```python
tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)

sample_size = min(500, len(df_train))
sample_texts = df_train['text'].sample(sample_size, random_state=RANDOM_SEED).tolist()
token_lengths = np.array([
    len(tokenizer(text, truncation=False)['input_ids'])
    for text in sample_texts
])

token_length_summary = pd.DataFrame([{
    'середня_довжина': round(float(token_lengths.mean()), 1),
    'медіана': round(float(np.median(token_lengths)), 1),
    'p90': round(float(np.percentile(token_lengths, 90)), 1),
    'p95': round(float(np.percentile(token_lengths, 95)), 1),
    f'частка_до_{MAX_LENGTH}_токенів': round(float((token_lengths <= MAX_LENGTH).mean()), 4),
}])
token_length_summary

```

    /usr/local/lib/python3.12/dist-packages/huggingface_hub/utils/_auth.py:94: UserWarning: 
    The secret `HF_TOKEN` does not exist in your Colab secrets.
    To authenticate with the Hugging Face Hub, create a token in your settings tab (https://huggingface.co/settings/tokens), set it as secret in your Google Colab and restart your session.
    You will be able to reuse this secret in all of your notebooks.
    Please note that authentication is recommended but still optional to access public models or datasets.
      warnings.warn(



    tokenizer_config.json:   0%|          | 0.00/25.0 [00:00<?, ?B/s]



    config.json:   0%|          | 0.00/615 [00:00<?, ?B/s]



    sentencepiece.bpe.model:   0%|          | 0.00/5.07M [00:00<?, ?B/s]



    tokenizer.json: 0.00B [00:00, ?B/s]


    /usr/local/lib/python3.12/dist-packages/transformers/tokenization_utils_base.py:1601: FutureWarning: `clean_up_tokenization_spaces` was not set. It will be set to `True` by default. This behavior will be depracted in transformers v4.45, and will be then set to `False` by default. For more details check this issue: https://github.com/huggingface/transformers/issues/31884
      warnings.warn(
    Token indices sequence length is longer than the specified maximum sequence length for this model (843 > 512). Running this sequence through the model will result in indexing errors






  <div id="df-93d31cc9-6d2a-4ca0-96aa-87d19a04c4a7" class="colab-df-container">
    <div>
<style scoped>
    .dataframe tbody tr th:only-of-type {
        vertical-align: middle;
    }

    .dataframe tbody tr th {
        vertical-align: top;
    }

    .dataframe thead th {
        text-align: right;
    }
</style>
<table border="1" class="dataframe">
  <thead>
    <tr style="text-align: right;">
      <th></th>
      <th>середня_довжина</th>
      <th>медіана</th>
      <th>p90</th>
      <th>p95</th>
      <th>частка_до_512_токенів</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>0</th>
      <td>1239.5</td>
      <td>809.0</td>
      <td>2515.1</td>
      <td>2692.8</td>
      <td>0.11</td>
    </tr>
  </tbody>
</table>
</div>
    <div class="colab-df-buttons">

  <div class="colab-df-container">
    <button class="colab-df-convert" onclick="convertToInteractive('df-93d31cc9-6d2a-4ca0-96aa-87d19a04c4a7')"
            title="Convert this dataframe to an interactive table."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960">
    <path d="M120-120v-720h720v720H120Zm60-500h600v-160H180v160Zm220 220h160v-160H400v160Zm0 220h160v-160H400v160ZM180-400h160v-160H180v160Zm440 0h160v-160H620v160ZM180-180h160v-160H180v160Zm440 0h160v-160H620v160Z"/>
  </svg>
    </button>

  <style>
    .colab-df-container {
      display:flex;
      gap: 12px;
    }

    .colab-df-convert {
      background-color: #E8F0FE;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: none;
      fill: #1967D2;
      height: 32px;
      padding: 0 0 0 0;
      width: 32px;
    }

    .colab-df-convert:hover {
      background-color: #E2EBFA;
      box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
      fill: #174EA6;
    }

    .colab-df-buttons div {
      margin-bottom: 4px;
    }

    [theme=dark] .colab-df-convert {
      background-color: #3B4455;
      fill: #D2E3FC;
    }

    [theme=dark] .colab-df-convert:hover {
      background-color: #434B5C;
      box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
      filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
      fill: #FFFFFF;
    }
  </style>

    <script>
      const buttonEl =
        document.querySelector('#df-93d31cc9-6d2a-4ca0-96aa-87d19a04c4a7 button.colab-df-convert');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      async function convertToInteractive(key) {
        const element = document.querySelector('#df-93d31cc9-6d2a-4ca0-96aa-87d19a04c4a7');
        const dataTable =
          await google.colab.kernel.invokeFunction('convertToInteractive',
                                                    [key], {});
        if (!dataTable) return;

        const docLinkHtml = 'Like what you see? Visit the ' +
          '<a target="_blank" href=https://colab.research.google.com/notebooks/data_table.ipynb>data table notebook</a>'
          + ' to learn more about interactive tables.';
        element.innerHTML = '';
        dataTable['output_type'] = 'display_data';
        await google.colab.output.renderOutput(dataTable, element);
        const docLink = document.createElement('div');
        docLink.innerHTML = docLinkHtml;
        element.appendChild(docLink);
      }
    </script>
  </div>


  <div id="id_fc0cd361-565a-4bf5-9d59-4d1555cfa396">
    <style>
      .colab-df-generate {
        background-color: #E8F0FE;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        display: none;
        fill: #1967D2;
        height: 32px;
        padding: 0 0 0 0;
        width: 32px;
      }

      .colab-df-generate:hover {
        background-color: #E2EBFA;
        box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
        fill: #174EA6;
      }

      [theme=dark] .colab-df-generate {
        background-color: #3B4455;
        fill: #D2E3FC;
      }

      [theme=dark] .colab-df-generate:hover {
        background-color: #434B5C;
        box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
        filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
        fill: #FFFFFF;
      }
    </style>
    <button class="colab-df-generate" onclick="generateWithVariable('token_length_summary')"
            title="Generate code using this dataframe."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px"viewBox="0 0 24 24"
       width="24px">
    <path d="M7,19H8.4L18.45,9,17,7.55,7,17.6ZM5,21V16.75L18.45,3.32a2,2,0,0,1,2.83,0l1.4,1.43a1.91,1.91,0,0,1,.58,1.4,1.91,1.91,0,0,1-.58,1.4L9.25,21ZM18.45,9,17,7.55Zm-12,3A5.31,5.31,0,0,0,4.9,8.1,5.31,5.31,0,0,0,1,6.5,5.31,5.31,0,0,0,4.9,4.9,5.31,5.31,0,0,0,6.5,1,5.31,5.31,0,0,0,8.1,4.9,5.31,5.31,0,0,0,12,6.5,5.46,5.46,0,0,0,6.5,12Z"/>
  </svg>
    </button>
    <script>
      (() => {
      const buttonEl =
        document.querySelector('#id_fc0cd361-565a-4bf5-9d59-4d1555cfa396 button.colab-df-generate');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      buttonEl.onclick = () => {
        google.colab.notebook.generateWithVariable('token_length_summary');
      }
      })();
    </script>
  </div>

    </div>
  </div>





```python
# ── Нормалізація тексту ───────────────────────────────────────────────────────

def robust_normalize(text: str) -> str:
    """NFKC + collapse whitespace. Застосовується перед кожною токенізацією."""
    text = unicodedata.normalize("NFKC", str(text))
    return re.sub(r'\s+', ' ', text).strip()


# ── Token coverage до random window ──────────────────────────────────────────

_sample_texts = df_train['text'].sample(min(500, len(df_train)), random_state=RANDOM_SEED).tolist()
_lengths = np.array([
    len(tokenizer.encode(robust_normalize(t), add_special_tokens=False))
    for t in _sample_texts
])
print(f"Token coverage (train sample n={len(_lengths)}):")
print(f"  Середня довжина : {_lengths.mean():.1f} токенів")
print(f"  Медіана          : {np.median(_lengths):.1f}")
print(f"  < {MAX_LENGTH} токенів  : {(_lengths < MAX_LENGTH).mean()*100:.1f}%  ← без вікна")
print(f"  ≥ {MAX_LENGTH} токенів  : {(_lengths >= MAX_LENGTH).mean()*100:.1f}%  ← random window")
print(f"  Макс              : {_lengths.max()}")


# ── Tokenize функції ──────────────────────────────────────────────────────────

TRAIN_CHUNKS_MIN = 2
TRAIN_CHUNKS_MAX = 3


def _get_random_window_ids(text: str) -> list[int]:
    """Token-level random window для train."""
    full_ids = tokenizer.encode(robust_normalize(text), add_special_tokens=False)
    window_size = MAX_LENGTH - 2  # місце для <s> і </s>
    if len(full_ids) > window_size:
        start = random.randint(0, len(full_ids) - window_size)
        return full_ids[start : start + window_size]
    return full_ids


def tokenize_train_batch(examples: dict) -> dict:
    """
    Multi-chunk train tokenization.

    Train бачить 2-3 random chunks на кожен текст, щоб режим навчання був ближчим
    до inference. Validation лишається швидкою 1-chunk оцінкою в Trainer, а test
    нижче рахується через повний sliding window.
    """
    all_input_ids, all_masks, all_labels = [], [], []
    for text, label in zip(examples['text'], examples['labels']):
        num_chunks = random.randint(TRAIN_CHUNKS_MIN, TRAIN_CHUNKS_MAX)
        for _ in range(num_chunks):
            chunk_ids = _get_random_window_ids(text)
            enc = tokenizer.prepare_for_model(
                chunk_ids, max_length=MAX_LENGTH, padding='max_length', truncation=False,
            )
            all_input_ids.append(enc['input_ids'])
            all_masks.append(enc['attention_mask'])
            all_labels.append(int(label))
    return {'input_ids': all_input_ids, 'attention_mask': all_masks, 'labels': all_labels}


def tokenize_eval_batch(examples: dict) -> dict:
    """Швидка 1-chunk оцінка для Trainer validation; test нижче йде sliding window."""
    normalized = [robust_normalize(t) for t in examples['text']]
    enc = tokenizer(normalized, max_length=MAX_LENGTH, padding='max_length', truncation=True)
    enc['labels'] = [int(label) for label in examples['labels']]
    return enc


def make_hf_dataset(df: pd.DataFrame, train_mode: bool = False) -> hf_datasets.Dataset:
    fn = tokenize_train_batch if train_mode else tokenize_eval_batch
    dataset = hf_datasets.Dataset.from_dict({
        'text': df['text'].tolist(),
        'labels': df['binary_label'].astype(int).tolist(),
    })
    dataset = dataset.map(fn, batched=True, batch_size=64, remove_columns=['text', 'labels'])
    dataset.set_format('torch')
    return dataset


ds_train = make_hf_dataset(df_train, train_mode=True)   # 2-3 random chunks per source text
_ds_train_source_n = len(df_train)
_train_chunks_per_text = len(ds_train) / max(_ds_train_source_n, 1)

ds_val   = make_hf_dataset(df_val,   train_mode=False)  # 1 chunk для швидкої Trainer eval
ds_test  = make_hf_dataset(df_test,  train_mode=False)  # не використовується напряму

print(f"\nDatasets: train={len(ds_train)}, val={len(ds_val)}, test={len(ds_test)}")
print(f"Train multi-chunk: source_texts={_ds_train_source_n}, avg_chunks_per_text={_train_chunks_per_text:.2f}")
print("Tokenization policy: train=2-3 random chunks/text, validation=1 fast chunk, test=sliding window.")

```

    Token coverage (train sample n=500):
      Середня довжина : 1237.5 токенів
      Медіана          : 807.0
      < 512 токенів  : 11.0%  ← без вікна
      ≥ 512 токенів  : 89.0%  ← random window
      Макс              : 3369



    Map:   0%|          | 0/25589 [00:00<?, ? examples/s]


    You're using a XLMRobertaTokenizerFast tokenizer. Please note that with a fast tokenizer, using the `__call__` method is faster than using a method to encode the text followed by a call to the `pad` method to get a padded encoding.



    Map:   0%|          | 0/3660 [00:00<?, ? examples/s]



    Map:   0%|          | 0/7277 [00:00<?, ? examples/s]


    
    Datasets: train=64030, val=3660, test=7277
    Train multi-chunk: source_texts=25589, avg_chunks_per_text=2.50
    Tokenization policy: train=2-3 random chunks/text, validation=1 fast chunk, test=sliding window.



```python
# ── Sliding window inference (повний текст → hybrid P(AI)) ───────────────────

SLIDING_CHUNK  = 512
SLIDING_STRIDE = 256
AGGREGATION_MEAN_WEIGHT = 0.7
AGGREGATION_MAX_WEIGHT = 0.3
TOPK_CHUNKS = 3


def _sliding_starts(num_tokens: int, window_size: int, stride: int) -> list[int]:
    if num_tokens <= window_size:
        return [0]
    starts = list(range(0, num_tokens - window_size, stride))
    if starts[-1] + window_size < num_tokens:
        starts.append(num_tokens - window_size)
    return starts


def _aggregate_chunk_probs(chunk_probs: list[float]) -> dict[str, float]:
    mean_val = float(np.mean(chunk_probs))
    max_val = float(np.max(chunk_probs))
    top_k = sorted(chunk_probs, reverse=True)[:TOPK_CHUNKS]
    topk_mean = float(np.mean(top_k))
    final_score = AGGREGATION_MEAN_WEIGHT * mean_val + AGGREGATION_MAX_WEIGHT * max_val
    return {
        'mean': mean_val,
        'max': max_val,
        'hybrid': float(final_score),
        'topk_mean': topk_mean,
    }


def count_sliding_chunks(
    texts: list[str],
    tokenizer_obj=None,
    chunk_size: int = SLIDING_CHUNK,
    stride: int = SLIDING_STRIDE,
) -> np.ndarray:
    if tokenizer_obj is None:
        tokenizer_obj = tokenizer
    window_size = chunk_size - 2
    counts = []
    for text in texts:
        full_ids = tokenizer_obj.encode(robust_normalize(text), add_special_tokens=False)
        counts.append(len(_sliding_starts(len(full_ids), window_size, stride)))
    return np.array(counts, dtype=int)


def sliding_window_predict(
    texts: list[str],
    model_obj,
    tokenizer_obj=None,
    chunk_size: int = SLIDING_CHUNK,
    stride: int     = SLIDING_STRIDE,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """
    Розбиває кожен текст на чанки з перекриттям stride та агрегує P(AI).
    Основний score: hybrid = 0.7 * mean(chunk_probs) + 0.3 * max(chunk_probs).
    Додатково повертає top-k mean для аналізу.

    train      → 2-3 random chunks/text
    validation → 1 fast chunk у Trainer eval
    test       → sliding window по всьому тексту з hybrid aggregation
    """
    if tokenizer_obj is None:
        tokenizer_obj = tokenizer
    model_obj.eval()
    window_size = chunk_size - 2  # місце для <s> і </s>

    mean_probs: list[float] = []
    max_probs:  list[float] = []
    hybrid_probs: list[float] = []
    topk_probs: list[float] = []
    num_chunks: list[int] = []

    for text in texts:
        full_ids = tokenizer_obj.encode(robust_normalize(text), add_special_tokens=False)
        starts = _sliding_starts(len(full_ids), window_size, stride)

        chunk_probs: list[float] = []
        for s in starts:
            chunk_ids = full_ids[s : s + window_size]
            enc = tokenizer_obj.prepare_for_model(
                chunk_ids, max_length=chunk_size, padding='max_length',
                truncation=False, return_tensors='pt',
            )
            enc = {k: v.to(DEVICE) for k, v in enc.items()}
            with torch.no_grad():
                logits = model_obj(**enc).logits
                prob   = torch.softmax(logits, dim=1)[0, LABEL2ID['ai']].item()
            chunk_probs.append(prob)

        aggregated = _aggregate_chunk_probs(chunk_probs)
        mean_probs.append(aggregated['mean'])
        max_probs.append(aggregated['max'])
        hybrid_probs.append(aggregated['hybrid'])
        topk_probs.append(aggregated['topk_mean'])
        num_chunks.append(len(starts))

    return (
        np.array(mean_probs),
        np.array(max_probs),
        np.array(hybrid_probs),
        np.array(topk_probs),
        np.array(num_chunks, dtype=int),
    )


print(
    f"sliding_window_predict готовий: chunk={SLIDING_CHUNK}, stride={SLIDING_STRIDE}, "
    f"aggregation=0.7*mean+0.3*max, top_k={TOPK_CHUNKS}"
)

```

    sliding_window_predict готовий: chunk=512, stride=256, aggregation=0.7*mean+0.3*max, top_k=3



```python
df_humanized = df_test[df_test['label'] == 'gemini_humanized'].copy().reset_index(drop=True)

if df_humanized.empty:
    warnings.warn(
        'У test split немає gemini_humanized прикладів. '
        'Перевірте POSITIVE_LABELS і split_manifest.',
        RuntimeWarning,
    )

dataset_size_summary = pd.DataFrame([
    {'частина': 'train',                 'кількість': len(df_train)},
    {'частина': 'validation',            'кількість': len(df_val)},
    {'частина': 'test',                  'кількість': len(df_test)},
    {'частина': 'gemini_humanized_test', 'кількість': len(df_humanized)},
])
print(f"gemini_humanized у test-сеті: {len(df_humanized)} прикладів")
dataset_size_summary
```

    gemini_humanized у test-сеті: 169 прикладів






  <div id="df-417635f4-74a0-4d91-aa7f-f33c48f6ee40" class="colab-df-container">
    <div>
<style scoped>
    .dataframe tbody tr th:only-of-type {
        vertical-align: middle;
    }

    .dataframe tbody tr th {
        vertical-align: top;
    }

    .dataframe thead th {
        text-align: right;
    }
</style>
<table border="1" class="dataframe">
  <thead>
    <tr style="text-align: right;">
      <th></th>
      <th>частина</th>
      <th>кількість</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>0</th>
      <td>train</td>
      <td>25589</td>
    </tr>
    <tr>
      <th>1</th>
      <td>validation</td>
      <td>3660</td>
    </tr>
    <tr>
      <th>2</th>
      <td>test</td>
      <td>7277</td>
    </tr>
    <tr>
      <th>3</th>
      <td>gemini_humanized_test</td>
      <td>169</td>
    </tr>
  </tbody>
</table>
</div>
    <div class="colab-df-buttons">

  <div class="colab-df-container">
    <button class="colab-df-convert" onclick="convertToInteractive('df-417635f4-74a0-4d91-aa7f-f33c48f6ee40')"
            title="Convert this dataframe to an interactive table."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960">
    <path d="M120-120v-720h720v720H120Zm60-500h600v-160H180v160Zm220 220h160v-160H400v160Zm0 220h160v-160H400v160ZM180-400h160v-160H180v160Zm440 0h160v-160H620v160ZM180-180h160v-160H180v160Zm440 0h160v-160H620v160Z"/>
  </svg>
    </button>

  <style>
    .colab-df-container {
      display:flex;
      gap: 12px;
    }

    .colab-df-convert {
      background-color: #E8F0FE;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: none;
      fill: #1967D2;
      height: 32px;
      padding: 0 0 0 0;
      width: 32px;
    }

    .colab-df-convert:hover {
      background-color: #E2EBFA;
      box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
      fill: #174EA6;
    }

    .colab-df-buttons div {
      margin-bottom: 4px;
    }

    [theme=dark] .colab-df-convert {
      background-color: #3B4455;
      fill: #D2E3FC;
    }

    [theme=dark] .colab-df-convert:hover {
      background-color: #434B5C;
      box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
      filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
      fill: #FFFFFF;
    }
  </style>

    <script>
      const buttonEl =
        document.querySelector('#df-417635f4-74a0-4d91-aa7f-f33c48f6ee40 button.colab-df-convert');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      async function convertToInteractive(key) {
        const element = document.querySelector('#df-417635f4-74a0-4d91-aa7f-f33c48f6ee40');
        const dataTable =
          await google.colab.kernel.invokeFunction('convertToInteractive',
                                                    [key], {});
        if (!dataTable) return;

        const docLinkHtml = 'Like what you see? Visit the ' +
          '<a target="_blank" href=https://colab.research.google.com/notebooks/data_table.ipynb>data table notebook</a>'
          + ' to learn more about interactive tables.';
        element.innerHTML = '';
        dataTable['output_type'] = 'display_data';
        await google.colab.output.renderOutput(dataTable, element);
        const docLink = document.createElement('div');
        docLink.innerHTML = docLinkHtml;
        element.appendChild(docLink);
      }
    </script>
  </div>


  <div id="id_3e96cc4e-b107-4783-8636-36b0e5a37fcc">
    <style>
      .colab-df-generate {
        background-color: #E8F0FE;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        display: none;
        fill: #1967D2;
        height: 32px;
        padding: 0 0 0 0;
        width: 32px;
      }

      .colab-df-generate:hover {
        background-color: #E2EBFA;
        box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
        fill: #174EA6;
      }

      [theme=dark] .colab-df-generate {
        background-color: #3B4455;
        fill: #D2E3FC;
      }

      [theme=dark] .colab-df-generate:hover {
        background-color: #434B5C;
        box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
        filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
        fill: #FFFFFF;
      }
    </style>
    <button class="colab-df-generate" onclick="generateWithVariable('dataset_size_summary')"
            title="Generate code using this dataframe."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px"viewBox="0 0 24 24"
       width="24px">
    <path d="M7,19H8.4L18.45,9,17,7.55,7,17.6ZM5,21V16.75L18.45,3.32a2,2,0,0,1,2.83,0l1.4,1.43a1.91,1.91,0,0,1,.58,1.4,1.91,1.91,0,0,1-.58,1.4L9.25,21ZM18.45,9,17,7.55Zm-12,3A5.31,5.31,0,0,0,4.9,8.1,5.31,5.31,0,0,0,1,6.5,5.31,5.31,0,0,0,4.9,4.9,5.31,5.31,0,0,0,6.5,1,5.31,5.31,0,0,0,8.1,4.9,5.31,5.31,0,0,0,12,6.5,5.46,5.46,0,0,0,6.5,12Z"/>
  </svg>
    </button>
    <script>
      (() => {
      const buttonEl =
        document.querySelector('#id_3e96cc4e-b107-4783-8636-36b0e5a37fcc button.colab-df-generate');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      buttonEl.onclick = () => {
        google.colab.notebook.generateWithVariable('dataset_size_summary');
      }
      })();
    </script>
  </div>

    </div>
  </div>




## 5. Навчання моделі

Навчається базова трансформерна модель XLM-RoBERTa для двох класів: human і ai. Валідаційна частина використовується для ранньої зупинки та вибору найкращого стану моделі за F1.

Для T4 GPU використовується змішана точність. Ефективний розмір пакета формується через накопичення градієнтів, щоб зменшити ризик нестачі пам’яті при довжині 512 токенів.



```python
def compute_all_metrics(
    labels: np.ndarray,
    predictions: np.ndarray,
    probabilities_ai: np.ndarray | None = None,
) -> dict:
    labels = np.asarray(labels)
    predictions = np.asarray(predictions)

    metrics = {
        'f1': float(f1_score(labels, predictions, average='binary', zero_division=0)),
        'accuracy': float(accuracy_score(labels, predictions)),
        'precision': float(precision_score(labels, predictions, zero_division=0)),
        'recall': float(recall_score(labels, predictions, zero_division=0)),
        'roc_auc': None,
    }

    if probabilities_ai is not None and len(np.unique(labels)) == 2:
        metrics['roc_auc'] = float(roc_auc_score(labels, probabilities_ai))

    return metrics


def logits_to_predictions(logits: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    probabilities_ai = torch.softmax(torch.tensor(logits, dtype=torch.float32), dim=1)[:, 1].numpy()
    predictions = np.argmax(logits, axis=1)
    return predictions, probabilities_ai


def compute_metrics(eval_pred) -> dict:
    logits, labels = eval_pred
    predictions, probabilities_ai = logits_to_predictions(logits)
    metrics = compute_all_metrics(labels, predictions, probabilities_ai)
    return {key: value for key, value in metrics.items() if value is not None}

```


```python
# ── Зважений Trainer для компенсації дисбалансу класів ──────────────────────
class WeightedTrainer(Trainer):
    def __init__(self, *args, class_weights=None, **kwargs):
        super().__init__(*args, **kwargs)
        self._class_weights = (
            torch.tensor(class_weights, dtype=torch.float).to(DEVICE)
            if class_weights is not None else None
        )

    def compute_loss(self, model, inputs, return_outputs=False, **kwargs):
        labels = inputs.pop('labels')
        outputs = model(**inputs)
        logits = outputs.logits
        loss_fct = torch.nn.CrossEntropyLoss(weight=self._class_weights)
        loss = loss_fct(logits.view(-1, model.config.num_labels), labels.view(-1))
        return (loss, outputs) if return_outputs else loss


# Ваги: обернено пропорційні частоті класу
n_human = int((df_train['binary_label'] == 0).sum())
n_ai    = int((df_train['binary_label'] == 1).sum())
total   = n_human + n_ai
w_human = round(total / (2 * n_human), 4)
w_ai    = round(total / (2 * n_ai), 4)
print(f'Train: human={n_human}, ai={n_ai} → ваги: human={w_human}, ai={w_ai}')

model = AutoModelForSequenceClassification.from_pretrained(
    MODEL_NAME,
    num_labels=2,
    id2label=ID2LABEL,
    label2id=LABEL2ID,
).to(DEVICE)


class DriveCheckpointCallback(TrainerCallback):
    def on_save(self, args, state, control, **kwargs):
        source = Path(args.output_dir) / f'checkpoint-{state.global_step}'
        target = CKPT_DIR / f'epoch_{state.epoch:.0f}_step_{state.global_step}'
        if source.exists():
            shutil.copytree(source, target, dirs_exist_ok=True)


training_kwargs = {
    'output_dir': str(TMP_DIR),
    'num_train_epochs': EPOCHS,
    'per_device_train_batch_size': BATCH_SIZE,
    'per_device_eval_batch_size': BATCH_SIZE,
    'gradient_accumulation_steps': GRAD_ACCUM,
    'learning_rate': LR,
    'weight_decay': WEIGHT_DECAY,
    'warmup_ratio': WARMUP_RATIO,
    'fp16': DEVICE.type == 'cuda',
    'save_strategy': 'epoch',
    'load_best_model_at_end': True,
    'metric_for_best_model': 'f1',
    'greater_is_better': True,
    'logging_steps': 50,
    'report_to': 'none',
    'dataloader_num_workers': 0,
    'seed': RANDOM_SEED,
    'data_seed': RANDOM_SEED,
}

training_args_params = signature(TrainingArguments.__init__).parameters
if 'evaluation_strategy' in training_args_params:
    training_kwargs['evaluation_strategy'] = 'epoch'
elif 'eval_strategy' in training_args_params:
    training_kwargs['eval_strategy'] = 'epoch'

training_args = TrainingArguments(**training_kwargs)

trainer = WeightedTrainer(
    model=model,
    args=training_args,
    train_dataset=ds_train,
    eval_dataset=ds_val,
    compute_metrics=compute_metrics,
    class_weights=[w_human, w_ai],
    callbacks=[
        DriveCheckpointCallback(),
        EarlyStoppingCallback(early_stopping_patience=2),
    ],
)
```

    Train: human=6223, ai=19366 → ваги: human=2.056, ai=0.6607



    model.safetensors:   0%|          | 0.00/1.12G [00:00<?, ?B/s]


    Some weights of XLMRobertaForSequenceClassification were not initialized from the model checkpoint at xlm-roberta-base and are newly initialized: ['classifier.dense.bias', 'classifier.dense.weight', 'classifier.out_proj.bias', 'classifier.out_proj.weight']
    You should probably TRAIN this model on a down-stream task to be able to use it for predictions and inference.
    /usr/local/lib/python3.12/dist-packages/transformers/training_args.py:1525: FutureWarning: `evaluation_strategy` is deprecated and will be removed in version 4.46 of 🤗 Transformers. Use `eval_strategy` instead
      warnings.warn(
    /usr/local/lib/python3.12/dist-packages/accelerate/accelerator.py:488: FutureWarning: `torch.cuda.amp.GradScaler(args...)` is deprecated. Please use `torch.amp.GradScaler('cuda', args...)` instead.
      self.scaler = torch.cuda.amp.GradScaler(**kwargs)



```python
train_result = trainer.train()
trainer.save_model(str(FINAL_MODEL_DIR))
tokenizer.save_pretrained(str(FINAL_MODEL_DIR))

```



    <div>

      <progress value='6003' max='6003' style='width:300px; height:20px; vertical-align: middle;'></progress>
      [6003/6003 2:30:24, Epoch 3/3]
    </div>
    <table border="1" class="dataframe">
  <thead>
 <tr style="text-align: left;">
      <th>Epoch</th>
      <th>Training Loss</th>
      <th>Validation Loss</th>
      <th>F1</th>
      <th>Accuracy</th>
      <th>Precision</th>
      <th>Recall</th>
      <th>Roc Auc</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>1</td>
      <td>0.008100</td>
      <td>0.028465</td>
      <td>0.996582</td>
      <td>0.994809</td>
      <td>0.993188</td>
      <td>1.000000</td>
      <td>0.999873</td>
    </tr>
    <tr>
      <td>2</td>
      <td>0.000100</td>
      <td>0.086059</td>
      <td>0.990170</td>
      <td>0.984973</td>
      <td>0.980531</td>
      <td>1.000000</td>
      <td>0.999848</td>
    </tr>
    <tr>
      <td>3</td>
      <td>0.000000</td>
      <td>0.055262</td>
      <td>0.993722</td>
      <td>0.990437</td>
      <td>0.987522</td>
      <td>1.000000</td>
      <td>0.999898</td>
    </tr>
  </tbody>
</table><p>





    ('/content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/final_model/tokenizer_config.json',
     '/content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/final_model/special_tokens_map.json',
     '/content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/final_model/sentencepiece.bpe.model',
     '/content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/final_model/added_tokens.json',
     '/content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/final_model/tokenizer.json')



## 6. Оцінювання на внутрішньорозподільному тесті

Внутрішньорозподільне оцінювання виконується на тестовій частині класів human і gemini_generation. Використовуються F1, Accuracy, Precision, Recall і ROC-AUC.

ROC-AUC тут є коректним, оскільки тестова частина містить обидва класи.



```python
# ── Sliding window inference (повний текст → hybrid P(AI)) ───────────────────

SLIDING_CHUNK  = 512
SLIDING_STRIDE = 256
AGGREGATION_MEAN_WEIGHT = 0.7
AGGREGATION_MAX_WEIGHT = 0.3
TOPK_CHUNKS = 3


def _sliding_starts(num_tokens: int, window_size: int, stride: int) -> list[int]:
    if num_tokens <= window_size:
        return [0]
    starts = list(range(0, num_tokens - window_size, stride))
    if starts[-1] + window_size < num_tokens:
        starts.append(num_tokens - window_size)
    return starts


def _aggregate_chunk_probs(chunk_probs: list[float]) -> dict[str, float]:
    mean_val = float(np.mean(chunk_probs))
    max_val = float(np.max(chunk_probs))
    top_k = sorted(chunk_probs, reverse=True)[:TOPK_CHUNKS]
    topk_mean = float(np.mean(top_k))
    final_score = AGGREGATION_MEAN_WEIGHT * mean_val + AGGREGATION_MAX_WEIGHT * max_val
    return {
        'mean': mean_val,
        'max': max_val,
        'hybrid': float(final_score),
        'topk_mean': topk_mean,
    }


def count_sliding_chunks(
    texts: list[str],
    tokenizer_obj=None,
    chunk_size: int = SLIDING_CHUNK,
    stride: int = SLIDING_STRIDE,
) -> np.ndarray:
    if tokenizer_obj is None:
        tokenizer_obj = tokenizer
    window_size = chunk_size - 2
    counts = []
    for text in texts:
        full_ids = tokenizer_obj.encode(robust_normalize(text), add_special_tokens=False)
        counts.append(len(_sliding_starts(len(full_ids), window_size, stride)))
    return np.array(counts, dtype=int)


def sliding_window_predict(
    texts: list[str],
    model_obj,
    tokenizer_obj=None,
    chunk_size: int = SLIDING_CHUNK,
    stride: int     = SLIDING_STRIDE,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """
    Розбиває кожен текст на чанки з перекриттям stride та агрегує P(AI).
    Основний score: hybrid = 0.7 * mean(chunk_probs) + 0.3 * max(chunk_probs).
    Додатково повертає top-k mean для аналізу.

    train      → 2-3 random chunks/text
    validation → 1 fast chunk у Trainer eval
    test       → sliding window по всьому тексту з hybrid aggregation
    """
    if tokenizer_obj is None:
        tokenizer_obj = tokenizer
    model_obj.eval()
    window_size = chunk_size - 2  # місце для <s> і </s>

    mean_probs: list[float] = []
    max_probs:  list[float] = []
    hybrid_probs: list[float] = []
    topk_probs: list[float] = []
    num_chunks: list[int] = []

    for text in texts:
        full_ids = tokenizer_obj.encode(robust_normalize(text), add_special_tokens=False)
        starts = _sliding_starts(len(full_ids), window_size, stride)

        chunk_probs: list[float] = []
        for s in starts:
            chunk_ids = full_ids[s : s + window_size]
            enc = tokenizer_obj.prepare_for_model(
                chunk_ids, max_length=chunk_size, padding='max_length', truncation=False,
            )
            # XLM-RoBERTa expects [batch, seq_len], so each chunk is wrapped as batch=1.
            enc = {
                key: torch.tensor([value], dtype=torch.long, device=DEVICE)
                for key, value in enc.items()
            }
            with torch.no_grad():
                logits = model_obj(**enc).logits
                prob   = torch.softmax(logits, dim=1)[0, LABEL2ID['ai']].item()
            chunk_probs.append(prob)

        aggregated = _aggregate_chunk_probs(chunk_probs)
        mean_probs.append(aggregated['mean'])
        max_probs.append(aggregated['max'])
        hybrid_probs.append(aggregated['hybrid'])
        topk_probs.append(aggregated['topk_mean'])
        num_chunks.append(len(starts))

    return (
        np.array(mean_probs),
        np.array(max_probs),
        np.array(hybrid_probs),
        np.array(topk_probs),
        np.array(num_chunks, dtype=int),
    )


print(
    f"sliding_window_predict готовий: chunk={SLIDING_CHUNK}, stride={SLIDING_STRIDE}, "
    f"aggregation=0.7*mean+0.3*max, top_k={TOPK_CHUNKS}"
)

```

    sliding_window_predict готовий: chunk=512, stride=256, aggregation=0.7*mean+0.3*max, top_k=3



```python
# ── In-distribution test: sliding window по всьому тексту ────────────────────
print("Sliding window inference на test-сеті (може зайняти кілька хвилин)...")

_test_texts  = df_test['text'].tolist()
test_labels = df_test['binary_label'].astype(int).values

sw_mean_probs, sw_max_probs, sw_hybrid_probs, sw_topk_probs, sw_num_chunks = sliding_window_predict(_test_texts, model)
test_predictions = (sw_hybrid_probs >= 0.5).astype(int)

print(
    "Sliding chunks/test text: "
    f"mean={sw_num_chunks.mean():.2f}, median={np.median(sw_num_chunks):.1f}, "
    f"p90={np.percentile(sw_num_chunks, 90):.1f}, max={sw_num_chunks.max()}"
)
print(
    "Aggregation example [0]: "
    f"mean={sw_mean_probs[0]:.4f}, max={sw_max_probs[0]:.4f}, "
    f"hybrid={sw_hybrid_probs[0]:.4f}, top{TOPK_CHUNKS}_mean={sw_topk_probs[0]:.4f}, "
    f"chunks={sw_num_chunks[0]}"
)

test_metrics = compute_all_metrics(test_labels, test_predictions, sw_hybrid_probs)
test_metrics.update({
    'probability_source': 'sliding_hybrid_0.7_mean_0.3_max',
    'mean_num_chunks': float(sw_num_chunks.mean()),
    'median_num_chunks': float(np.median(sw_num_chunks)),
})
test_report  = classification_report(
    test_labels, test_predictions,
    target_names=['human', 'ai'],
    output_dict=True,
    zero_division=0,
)

print(classification_report(test_labels, test_predictions, target_names=['human', 'ai'], zero_division=0))
pd.DataFrame([test_metrics]).round(4)

```

    Sliding window inference на test-сеті (може зайняти кілька хвилин)...
    Sliding chunks/test text: mean=4.45, median=3.0, p90=10.0, max=14
    Aggregation example [0]: mean=0.0000, max=0.0000, hybrid=0.0000, top3_mean=0.0000, chunks=2
                  precision    recall  f1-score   support
    
           human       1.00      0.97      0.98      1777
              ai       0.99      1.00      0.99      5500
    
        accuracy                           0.99      7277
       macro avg       0.99      0.98      0.99      7277
    weighted avg       0.99      0.99      0.99      7277
    






  <div id="df-d8cb809f-2d85-4741-a41b-18e3df6d6fb3" class="colab-df-container">
    <div>
<style scoped>
    .dataframe tbody tr th:only-of-type {
        vertical-align: middle;
    }

    .dataframe tbody tr th {
        vertical-align: top;
    }

    .dataframe thead th {
        text-align: right;
    }
</style>
<table border="1" class="dataframe">
  <thead>
    <tr style="text-align: right;">
      <th></th>
      <th>f1</th>
      <th>accuracy</th>
      <th>precision</th>
      <th>recall</th>
      <th>roc_auc</th>
      <th>probability_source</th>
      <th>mean_num_chunks</th>
      <th>median_num_chunks</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>0</th>
      <td>0.9945</td>
      <td>0.9916</td>
      <td>0.989</td>
      <td>1.0</td>
      <td>1.0</td>
      <td>sliding_hybrid_0.7_mean_0.3_max</td>
      <td>4.4458</td>
      <td>3.0</td>
    </tr>
  </tbody>
</table>
</div>
    <div class="colab-df-buttons">

  <div class="colab-df-container">
    <button class="colab-df-convert" onclick="convertToInteractive('df-d8cb809f-2d85-4741-a41b-18e3df6d6fb3')"
            title="Convert this dataframe to an interactive table."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960">
    <path d="M120-120v-720h720v720H120Zm60-500h600v-160H180v160Zm220 220h160v-160H400v160Zm0 220h160v-160H400v160ZM180-400h160v-160H180v160Zm440 0h160v-160H620v160ZM180-180h160v-160H180v160Zm440 0h160v-160H620v160Z"/>
  </svg>
    </button>

  <style>
    .colab-df-container {
      display:flex;
      gap: 12px;
    }

    .colab-df-convert {
      background-color: #E8F0FE;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: none;
      fill: #1967D2;
      height: 32px;
      padding: 0 0 0 0;
      width: 32px;
    }

    .colab-df-convert:hover {
      background-color: #E2EBFA;
      box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
      fill: #174EA6;
    }

    .colab-df-buttons div {
      margin-bottom: 4px;
    }

    [theme=dark] .colab-df-convert {
      background-color: #3B4455;
      fill: #D2E3FC;
    }

    [theme=dark] .colab-df-convert:hover {
      background-color: #434B5C;
      box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
      filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
      fill: #FFFFFF;
    }
  </style>

    <script>
      const buttonEl =
        document.querySelector('#df-d8cb809f-2d85-4741-a41b-18e3df6d6fb3 button.colab-df-convert');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      async function convertToInteractive(key) {
        const element = document.querySelector('#df-d8cb809f-2d85-4741-a41b-18e3df6d6fb3');
        const dataTable =
          await google.colab.kernel.invokeFunction('convertToInteractive',
                                                    [key], {});
        if (!dataTable) return;

        const docLinkHtml = 'Like what you see? Visit the ' +
          '<a target="_blank" href=https://colab.research.google.com/notebooks/data_table.ipynb>data table notebook</a>'
          + ' to learn more about interactive tables.';
        element.innerHTML = '';
        dataTable['output_type'] = 'display_data';
        await google.colab.output.renderOutput(dataTable, element);
        const docLink = document.createElement('div');
        docLink.innerHTML = docLinkHtml;
        element.appendChild(docLink);
      }
    </script>
  </div>


    </div>
  </div>




## 7. Per-class breakdown на test-сеті (sliding window)

`gemini_humanized` тепер входить до тренувального розподілу, тому окремого OOD-тесту немає.
Проводимо per-class аналіз на test-сеті з повним sliding window inference.

**Очікується:**
- `gemini_humanized` матиме найвищий `escaped_rate` — найскладніший клас
- `escaped_rate > 0` для хоча б одного класу — модель не перенавчилась
- Якщо всі escaped = 0 → shortcut не усунений, потрібне додаткове аугментування


```python
# ── Per-class breakdown (test, sliding window) ────────────────────────────────
AI_CLASSES = ['gemini_generation', 'gpt_generation', 'gemini_paraphrase', 'gemini_humanized']
per_class_rows = []

for cls in AI_CLASSES:
    mask = df_test['label'] == cls
    if mask.sum() == 0:
        print(f"  {cls}: немає прикладів у test-сеті")
        continue
    cls_texts  = df_test.loc[mask, 'text'].tolist()
    cls_labels = df_test.loc[mask, 'binary_label'].astype(int).values
    cls_mean, cls_max, cls_hybrid, cls_topk, cls_chunks = sliding_window_predict(cls_texts, model)
    cls_preds  = (cls_hybrid >= 0.5).astype(int)
    escaped    = int((cls_preds == 0).sum())
    per_class_rows.append({
        'клас':             cls,
        'n':                int(mask.sum()),
        'F1':               round(f1_score(cls_labels, cls_preds, zero_division=0), 4),
        'escaped':          escaped,
        'escaped_rate':     round(escaped / max(int(mask.sum()), 1), 4),
        'mean_P(AI)':       round(float(cls_mean.mean()), 4),
        'max_P(AI)':        round(float(cls_max.mean()), 4),
        'hybrid_P(AI)':     round(float(cls_hybrid.mean()), 4),
        f'top{TOPK_CHUNKS}_P(AI)': round(float(cls_topk.mean()), 4),
        'mean_chunks':      round(float(cls_chunks.mean()), 2),
    })
    print(f"  {cls}: F1={per_class_rows[-1]['F1']}, "
          f"escaped={escaped}/{int(mask.sum())} ({per_class_rows[-1]['escaped_rate']*100:.1f}%), "
          f"chunks_mean={per_class_rows[-1]['mean_chunks']}")

per_class_df = pd.DataFrame(per_class_rows)

# ood_metrics — gemini_humanized окремо (для зворотної сумісності save_config)
_hum = per_class_df[per_class_df['клас'] == 'gemini_humanized']
ood_metrics = _hum.iloc[0].to_dict() if not _hum.empty else {}

per_class_df

```

      gemini_generation: F1=1.0, escaped=0/1777 (0.0%), chunks_mean=4.53
      gpt_generation: F1=1.0, escaped=0/1777 (0.0%), chunks_mean=4.11
      gemini_paraphrase: F1=1.0, escaped=0/1777 (0.0%), chunks_mean=4.5
      gemini_humanized: F1=1.0, escaped=0/169 (0.0%), chunks_mean=4.05






  <div id="df-f728a9c6-47e6-48c4-868e-d4bc7ad52595" class="colab-df-container">
    <div>
<style scoped>
    .dataframe tbody tr th:only-of-type {
        vertical-align: middle;
    }

    .dataframe tbody tr th {
        vertical-align: top;
    }

    .dataframe thead th {
        text-align: right;
    }
</style>
<table border="1" class="dataframe">
  <thead>
    <tr style="text-align: right;">
      <th></th>
      <th>клас</th>
      <th>n</th>
      <th>F1</th>
      <th>escaped</th>
      <th>escaped_rate</th>
      <th>mean_P(AI)</th>
      <th>max_P(AI)</th>
      <th>hybrid_P(AI)</th>
      <th>top3_P(AI)</th>
      <th>mean_chunks</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>0</th>
      <td>gemini_generation</td>
      <td>1777</td>
      <td>1.0</td>
      <td>0</td>
      <td>0.0</td>
      <td>0.9998</td>
      <td>1.0</td>
      <td>0.9998</td>
      <td>0.9998</td>
      <td>4.53</td>
    </tr>
    <tr>
      <th>1</th>
      <td>gpt_generation</td>
      <td>1777</td>
      <td>1.0</td>
      <td>0</td>
      <td>0.0</td>
      <td>1.0000</td>
      <td>1.0</td>
      <td>1.0000</td>
      <td>1.0000</td>
      <td>4.11</td>
    </tr>
    <tr>
      <th>2</th>
      <td>gemini_paraphrase</td>
      <td>1777</td>
      <td>1.0</td>
      <td>0</td>
      <td>0.0</td>
      <td>1.0000</td>
      <td>1.0</td>
      <td>1.0000</td>
      <td>1.0000</td>
      <td>4.50</td>
    </tr>
    <tr>
      <th>3</th>
      <td>gemini_humanized</td>
      <td>169</td>
      <td>1.0</td>
      <td>0</td>
      <td>0.0</td>
      <td>0.9980</td>
      <td>1.0</td>
      <td>0.9986</td>
      <td>0.9980</td>
      <td>4.05</td>
    </tr>
  </tbody>
</table>
</div>
    <div class="colab-df-buttons">

  <div class="colab-df-container">
    <button class="colab-df-convert" onclick="convertToInteractive('df-f728a9c6-47e6-48c4-868e-d4bc7ad52595')"
            title="Convert this dataframe to an interactive table."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960">
    <path d="M120-120v-720h720v720H120Zm60-500h600v-160H180v160Zm220 220h160v-160H400v160Zm0 220h160v-160H400v160ZM180-400h160v-160H180v160Zm440 0h160v-160H620v160ZM180-180h160v-160H180v160Zm440 0h160v-160H620v160Z"/>
  </svg>
    </button>

  <style>
    .colab-df-container {
      display:flex;
      gap: 12px;
    }

    .colab-df-convert {
      background-color: #E8F0FE;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: none;
      fill: #1967D2;
      height: 32px;
      padding: 0 0 0 0;
      width: 32px;
    }

    .colab-df-convert:hover {
      background-color: #E2EBFA;
      box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
      fill: #174EA6;
    }

    .colab-df-buttons div {
      margin-bottom: 4px;
    }

    [theme=dark] .colab-df-convert {
      background-color: #3B4455;
      fill: #D2E3FC;
    }

    [theme=dark] .colab-df-convert:hover {
      background-color: #434B5C;
      box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
      filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
      fill: #FFFFFF;
    }
  </style>

    <script>
      const buttonEl =
        document.querySelector('#df-f728a9c6-47e6-48c4-868e-d4bc7ad52595 button.colab-df-convert');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      async function convertToInteractive(key) {
        const element = document.querySelector('#df-f728a9c6-47e6-48c4-868e-d4bc7ad52595');
        const dataTable =
          await google.colab.kernel.invokeFunction('convertToInteractive',
                                                    [key], {});
        if (!dataTable) return;

        const docLinkHtml = 'Like what you see? Visit the ' +
          '<a target="_blank" href=https://colab.research.google.com/notebooks/data_table.ipynb>data table notebook</a>'
          + ' to learn more about interactive tables.';
        element.innerHTML = '';
        dataTable['output_type'] = 'display_data';
        await google.colab.output.renderOutput(dataTable, element);
        const docLink = document.createElement('div');
        docLink.innerHTML = docLinkHtml;
        element.appendChild(docLink);
      }
    </script>
  </div>


  <div id="id_485741b8-951d-4715-a9cf-8cb50762f50c">
    <style>
      .colab-df-generate {
        background-color: #E8F0FE;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        display: none;
        fill: #1967D2;
        height: 32px;
        padding: 0 0 0 0;
        width: 32px;
      }

      .colab-df-generate:hover {
        background-color: #E2EBFA;
        box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
        fill: #174EA6;
      }

      [theme=dark] .colab-df-generate {
        background-color: #3B4455;
        fill: #D2E3FC;
      }

      [theme=dark] .colab-df-generate:hover {
        background-color: #434B5C;
        box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
        filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
        fill: #FFFFFF;
      }
    </style>
    <button class="colab-df-generate" onclick="generateWithVariable('per_class_df')"
            title="Generate code using this dataframe."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px"viewBox="0 0 24 24"
       width="24px">
    <path d="M7,19H8.4L18.45,9,17,7.55,7,17.6ZM5,21V16.75L18.45,3.32a2,2,0,0,1,2.83,0l1.4,1.43a1.91,1.91,0,0,1,.58,1.4,1.91,1.91,0,0,1-.58,1.4L9.25,21ZM18.45,9,17,7.55Zm-12,3A5.31,5.31,0,0,0,4.9,8.1,5.31,5.31,0,0,0,1,6.5,5.31,5.31,0,0,0,4.9,4.9,5.31,5.31,0,0,0,6.5,1,5.31,5.31,0,0,0,8.1,4.9,5.31,5.31,0,0,0,12,6.5,5.46,5.46,0,0,0,6.5,12Z"/>
  </svg>
    </button>
    <script>
      (() => {
      const buttonEl =
        document.querySelector('#id_485741b8-951d-4715-a9cf-8cb50762f50c button.colab-df-generate');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      buttonEl.onclick = () => {
        google.colab.notebook.generateWithVariable('per_class_df');
      }
      })();
    </script>
  </div>

    </div>
  </div>




## 8. Аналіз результатів

Графік показує розподіл P(AI), тобто ймовірність належності тексту до класу AI.

Для людських текстів очікуються низькі значення P(AI). Для звичайних текстів gemini_generation очікуються високі значення. Для gemini_humanized важливим є зміщення розподілу: що ближче він до людського класу, то складнішим є виявлення таких AI-текстів.



```python
# ── P(AI) distribution plots ──────────────────────────────────────────────────
val_output = trainer.predict(ds_val)
val_predictions, val_probabilities_ai = logits_to_predictions(val_output.predictions)
val_labels  = val_output.label_ids
val_metrics = compute_all_metrics(val_labels, val_predictions, val_probabilities_ai)

AI_CLASS_COLORS = {
    'gemini_generation':  '#F44336',
    'gpt_generation':     '#E91E63',
    'gemini_paraphrase':  '#FF9800',
    'gemini_humanized':   '#4CAF50',
}

fig, axes = plt.subplots(1, 2, figsize=(14, 5))

# Histogram: основний P(AI) = hybrid sliding score
axes[0].hist(
    sw_hybrid_probs[test_labels == LABEL2ID['human']],
    bins=30, alpha=0.65, color='#2196F3', label='human', density=True,
)
for cls, color in AI_CLASS_COLORS.items():
    mask = df_test['label'].values == cls
    if mask.sum() == 0:
        continue
    axes[0].hist(
        sw_hybrid_probs[mask], bins=30, alpha=0.5,
        color=color, label=cls, density=True,
    )
axes[0].axvline(0.5, color='black', linestyle='--', linewidth=1)
axes[0].set_title('Розподіл P(AI) · sliding hybrid · test-сет')
axes[0].set_xlabel('P(AI) hybrid')
axes[0].set_ylabel('Щільність')
axes[0].legend(fontsize=8)

# Boxplot: per class
bp_data, bp_labels, bp_colors = [], [], []
bp_data.append(sw_hybrid_probs[test_labels == LABEL2ID['human']])
bp_labels.append('human')
bp_colors.append('#2196F3')
for cls, color in AI_CLASS_COLORS.items():
    mask = df_test['label'].values == cls
    if mask.sum() == 0:
        continue
    bp_data.append(sw_hybrid_probs[mask])
    bp_labels.append(cls.replace('gemini_', 'g_'))
    bp_colors.append(color)

bp = axes[1].boxplot(bp_data, patch_artist=True, medianprops={'color': 'black', 'linewidth': 2})
for patch, color in zip(bp['boxes'], bp_colors):
    patch.set_facecolor(color)
    patch.set_alpha(0.75)
axes[1].set_xticks(range(1, len(bp_labels) + 1))
axes[1].set_xticklabels(bp_labels, rotation=20, ha='right', fontsize=8)
axes[1].axhline(0.5, color='black', linestyle='--', linewidth=1)
axes[1].set_ylabel('P(AI) hybrid')
axes[1].set_title('P(AI) по класах · test-сет')

plt.tight_layout()
probability_plot_path = PLOT_DIR / 'probability_ai_distribution.png'
plt.savefig(probability_plot_path, bbox_inches='tight')
plt.show()
print(f"✓ Графік збережено: {probability_plot_path}")

```






    
![png](18_TRANSFORMER_BASELINE_files/18_TRANSFORMER_BASELINE_24_1.png)
    


    ✓ Графік збережено: /content/drive/MyDrive/ai-detector/outputs/v8/plots/transformer_all_ai/probability_ai_distribution.png


## 9. Збереження артефактів

Після виконання ноутбука зберігаються модель, токенізатор, конфігурація моделі, параметри навчання, метрики та узагальнений JSON з результатами. Це дає змогу повторно завантажити модель для передбачення без нового навчання.



```python
save_config = {
    'model_name':                   MODEL_NAME,
    'dataset_version':              DATASET_VERSION,
    'dataset_path':                 str(DATASET_PATH),
    'split_manifest_path':          str(SPLIT_MANIFEST_PATH),
    'split_strategy':               split_strategy,
    'random_seed':                  RANDOM_SEED,
    'max_length':                   MAX_LENGTH,
    'batch_size':                   BATCH_SIZE,
    'gradient_accumulation_steps':  GRAD_ACCUM,
    'effective_batch_size':         BATCH_SIZE * GRAD_ACCUM,
    'learning_rate':                LR,
    'epochs':                       EPOCHS,
    'warmup_ratio':                 WARMUP_RATIO,
    'weight_decay':                 WEIGHT_DECAY,
    'fp16':                         DEVICE.type == 'cuda',
    'device':                       str(DEVICE),
    'device_name':                  DEVICE_NAME,
    'label2id':                     LABEL2ID,
    'id2label':                     ID2LABEL,
    'train_tokenization':           'multi_random_window_2_to_3_chunks_per_text',
    'train_chunks_min':             TRAIN_CHUNKS_MIN,
    'train_chunks_max':             TRAIN_CHUNKS_MAX,
    'train_source_texts':           int(len(df_train)),
    'train_tokenized_samples':      int(len(ds_train)),
    'train_avg_chunks_per_text':    float(_train_chunks_per_text),
    'validation_tokenization':      'single_fast_chunk_for_trainer_eval',
    'test_tokenization':            'sliding_window',
    'inference_aggregation':        'hybrid_0.7_mean_0.3_max',
    'aggregation_mean_weight':      AGGREGATION_MEAN_WEIGHT,
    'aggregation_max_weight':       AGGREGATION_MAX_WEIGHT,
    'topk_chunks':                  TOPK_CHUNKS,
    'sliding_chunk':                SLIDING_CHUNK,
    'sliding_stride':               SLIDING_STRIDE,
    'test_mean_sliding_chunks':     float(sw_num_chunks.mean()),
    'test_median_sliding_chunks':   float(np.median(sw_num_chunks)),
}

metrics_table = pd.DataFrame([
    {'part': 'validation',           **val_metrics},
    {'part': 'in_distribution_test', **test_metrics},
])

results_payload = {
    'config':   save_config,
    'training': {
        'loss':            round(float(train_result.training_loss), 6),
        'runtime_sec':     round(float(train_result.metrics.get('train_runtime', 0)), 2),
        'samples_per_sec': round(float(train_result.metrics.get('train_samples_per_second', 0)), 4),
    },
    'metrics': {
        'validation':           val_metrics,
        'in_distribution_test': test_metrics,
        'per_class_test':       per_class_df.to_dict('records'),
    },
    'classification_report_test': test_report,
    'artifacts': {
        'model_dir':        str(FINAL_MODEL_DIR),
        'probability_plot': str(probability_plot_path),
    },
}

save_config_path  = RESULTS_DIR / 'save_config.json'
results_json_path = RESULTS_DIR / 'transformer_all_ai_results.json'
metrics_json_path = RESULTS_DIR / 'transformer_all_ai_metrics.json'
metrics_csv_path  = RESULTS_DIR / 'transformer_all_ai_metrics.csv'

save_config_path.write_text( json.dumps(save_config,                   ensure_ascii=False, indent=2), encoding='utf-8')
results_json_path.write_text(json.dumps(results_payload,               ensure_ascii=False, indent=2), encoding='utf-8')
metrics_json_path.write_text(json.dumps(results_payload['metrics'],    ensure_ascii=False, indent=2), encoding='utf-8')
metrics_table.to_csv(metrics_csv_path, index=False)

artifact_summary = pd.DataFrame([
    {'артефакт': 'модель і токенізатор',  'шлях': str(FINAL_MODEL_DIR)},
    {'артефакт': 'конфігурація навчання', 'шлях': str(save_config_path)},
    {'артефакт': 'результати JSON',       'шлях': str(results_json_path)},
    {'артефакт': 'метрики JSON',          'шлях': str(metrics_json_path)},
    {'артефакт': 'метрики CSV',           'шлях': str(metrics_csv_path)},
])
artifact_summary

```





  <div id="df-d535d992-f305-45a4-873e-c493adc62b4d" class="colab-df-container">
    <div>
<style scoped>
    .dataframe tbody tr th:only-of-type {
        vertical-align: middle;
    }

    .dataframe tbody tr th {
        vertical-align: top;
    }

    .dataframe thead th {
        text-align: right;
    }
</style>
<table border="1" class="dataframe">
  <thead>
    <tr style="text-align: right;">
      <th></th>
      <th>артефакт</th>
      <th>шлях</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>0</th>
      <td>модель і токенізатор</td>
      <td>/content/drive/MyDrive/ai-detector/outputs/v8/...</td>
    </tr>
    <tr>
      <th>1</th>
      <td>конфігурація навчання</td>
      <td>/content/drive/MyDrive/ai-detector/outputs/v8/...</td>
    </tr>
    <tr>
      <th>2</th>
      <td>результати JSON</td>
      <td>/content/drive/MyDrive/ai-detector/outputs/v8/...</td>
    </tr>
    <tr>
      <th>3</th>
      <td>метрики JSON</td>
      <td>/content/drive/MyDrive/ai-detector/outputs/v8/...</td>
    </tr>
    <tr>
      <th>4</th>
      <td>метрики CSV</td>
      <td>/content/drive/MyDrive/ai-detector/outputs/v8/...</td>
    </tr>
  </tbody>
</table>
</div>
    <div class="colab-df-buttons">

  <div class="colab-df-container">
    <button class="colab-df-convert" onclick="convertToInteractive('df-d535d992-f305-45a4-873e-c493adc62b4d')"
            title="Convert this dataframe to an interactive table."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960">
    <path d="M120-120v-720h720v720H120Zm60-500h600v-160H180v160Zm220 220h160v-160H400v160Zm0 220h160v-160H400v160ZM180-400h160v-160H180v160Zm440 0h160v-160H620v160ZM180-180h160v-160H180v160Zm440 0h160v-160H620v160Z"/>
  </svg>
    </button>

  <style>
    .colab-df-container {
      display:flex;
      gap: 12px;
    }

    .colab-df-convert {
      background-color: #E8F0FE;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: none;
      fill: #1967D2;
      height: 32px;
      padding: 0 0 0 0;
      width: 32px;
    }

    .colab-df-convert:hover {
      background-color: #E2EBFA;
      box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
      fill: #174EA6;
    }

    .colab-df-buttons div {
      margin-bottom: 4px;
    }

    [theme=dark] .colab-df-convert {
      background-color: #3B4455;
      fill: #D2E3FC;
    }

    [theme=dark] .colab-df-convert:hover {
      background-color: #434B5C;
      box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
      filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
      fill: #FFFFFF;
    }
  </style>

    <script>
      const buttonEl =
        document.querySelector('#df-d535d992-f305-45a4-873e-c493adc62b4d button.colab-df-convert');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      async function convertToInteractive(key) {
        const element = document.querySelector('#df-d535d992-f305-45a4-873e-c493adc62b4d');
        const dataTable =
          await google.colab.kernel.invokeFunction('convertToInteractive',
                                                    [key], {});
        if (!dataTable) return;

        const docLinkHtml = 'Like what you see? Visit the ' +
          '<a target="_blank" href=https://colab.research.google.com/notebooks/data_table.ipynb>data table notebook</a>'
          + ' to learn more about interactive tables.';
        element.innerHTML = '';
        dataTable['output_type'] = 'display_data';
        await google.colab.output.renderOutput(dataTable, element);
        const docLink = document.createElement('div');
        docLink.innerHTML = docLinkHtml;
        element.appendChild(docLink);
      }
    </script>
  </div>


  <div id="id_0c5775c3-4146-41aa-b022-a11c6d8dae73">
    <style>
      .colab-df-generate {
        background-color: #E8F0FE;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        display: none;
        fill: #1967D2;
        height: 32px;
        padding: 0 0 0 0;
        width: 32px;
      }

      .colab-df-generate:hover {
        background-color: #E2EBFA;
        box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
        fill: #174EA6;
      }

      [theme=dark] .colab-df-generate {
        background-color: #3B4455;
        fill: #D2E3FC;
      }

      [theme=dark] .colab-df-generate:hover {
        background-color: #434B5C;
        box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
        filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
        fill: #FFFFFF;
      }
    </style>
    <button class="colab-df-generate" onclick="generateWithVariable('artifact_summary')"
            title="Generate code using this dataframe."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px"viewBox="0 0 24 24"
       width="24px">
    <path d="M7,19H8.4L18.45,9,17,7.55,7,17.6ZM5,21V16.75L18.45,3.32a2,2,0,0,1,2.83,0l1.4,1.43a1.91,1.91,0,0,1,.58,1.4,1.91,1.91,0,0,1-.58,1.4L9.25,21ZM18.45,9,17,7.55Zm-12,3A5.31,5.31,0,0,0,4.9,8.1,5.31,5.31,0,0,0,1,6.5,5.31,5.31,0,0,0,4.9,4.9,5.31,5.31,0,0,0,6.5,1,5.31,5.31,0,0,0,8.1,4.9,5.31,5.31,0,0,0,12,6.5,5.46,5.46,0,0,0,6.5,12Z"/>
  </svg>
    </button>
    <script>
      (() => {
      const buttonEl =
        document.querySelector('#id_0c5775c3-4146-41aa-b022-a11c6d8dae73 button.colab-df-generate');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      buttonEl.onclick = () => {
        google.colab.notebook.generateWithVariable('artifact_summary');
      }
      })();
    </script>
  </div>

    </div>
  </div>





```python
def load_model_for_inference(path: str | Path):
    model_path = Path(path)
    tok = AutoTokenizer.from_pretrained(model_path)
    cfg = AutoConfig.from_pretrained(model_path)
    mdl = AutoModelForSequenceClassification.from_pretrained(model_path, config=cfg)
    mdl.to(DEVICE)
    mdl.eval()
    return tok, mdl, cfg


def predict_ai_probability(
    texts: list[str],
    model_path: str | Path = FINAL_MODEL_DIR,
    chunk_size: int = SLIDING_CHUNK,
    stride: int     = SLIDING_STRIDE,
) -> pd.DataFrame:
    """
    Sliding window inference для довгих текстів.

    Основний probability_ai = hybrid = 0.7 * mean + 0.3 * max.
    Повертає також mean/max/top-k і кількість chunks для діагностики.
    """
    tok, mdl, _ = load_model_for_inference(model_path)

    mean_probs, max_probs, hybrid_probs, topk_probs, num_chunks = sliding_window_predict(
        texts, mdl, tokenizer_obj=tok, chunk_size=chunk_size, stride=stride,
    )

    return pd.DataFrame({
        'text':                    texts,
        'probability_ai':          hybrid_probs.round(6),
        'probability_ai_mean':     mean_probs.round(6),
        'probability_ai_max':      max_probs.round(6),
        f'probability_ai_top{TOPK_CHUNKS}_mean': topk_probs.round(6),
        'num_chunks':              num_chunks,
        'predicted_label':         np.where(hybrid_probs >= 0.5, 'ai', 'human'),
    })


# ── Smoke test ────────────────────────────────────────────────────────────────
_demo = [
    "Штучний інтелект суттєво змінює підходи до освіти та наукових досліджень у всьому світі.",
    "Ну і куди ти поліз? Я взагалі не розумію нащо це все.",
]
print("Smoke test (sliding hybrid inference):")
predict_ai_probability(_demo)

```

    Smoke test (sliding hybrid inference):


    You're using a XLMRobertaTokenizerFast tokenizer. Please note that with a fast tokenizer, using the `__call__` method is faster than using a method to encode the text followed by a call to the `pad` method to get a padded encoding.






  <div id="df-0ca7454b-2aa4-4c35-a334-defc245de94b" class="colab-df-container">
    <div>
<style scoped>
    .dataframe tbody tr th:only-of-type {
        vertical-align: middle;
    }

    .dataframe tbody tr th {
        vertical-align: top;
    }

    .dataframe thead th {
        text-align: right;
    }
</style>
<table border="1" class="dataframe">
  <thead>
    <tr style="text-align: right;">
      <th></th>
      <th>text</th>
      <th>probability_ai</th>
      <th>probability_ai_mean</th>
      <th>probability_ai_max</th>
      <th>probability_ai_top3_mean</th>
      <th>num_chunks</th>
      <th>predicted_label</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>0</th>
      <td>Штучний інтелект суттєво змінює підходи до осв...</td>
      <td>0.999964</td>
      <td>0.999964</td>
      <td>0.999964</td>
      <td>0.999964</td>
      <td>1</td>
      <td>ai</td>
    </tr>
    <tr>
      <th>1</th>
      <td>Ну і куди ти поліз? Я взагалі не розумію нащо ...</td>
      <td>0.375321</td>
      <td>0.375321</td>
      <td>0.375321</td>
      <td>0.375321</td>
      <td>1</td>
      <td>human</td>
    </tr>
  </tbody>
</table>
</div>
    <div class="colab-df-buttons">

  <div class="colab-df-container">
    <button class="colab-df-convert" onclick="convertToInteractive('df-0ca7454b-2aa4-4c35-a334-defc245de94b')"
            title="Convert this dataframe to an interactive table."
            style="display:none;">

  <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960">
    <path d="M120-120v-720h720v720H120Zm60-500h600v-160H180v160Zm220 220h160v-160H400v160Zm0 220h160v-160H400v160ZM180-400h160v-160H180v160Zm440 0h160v-160H620v160ZM180-180h160v-160H180v160Zm440 0h160v-160H620v160Z"/>
  </svg>
    </button>

  <style>
    .colab-df-container {
      display:flex;
      gap: 12px;
    }

    .colab-df-convert {
      background-color: #E8F0FE;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: none;
      fill: #1967D2;
      height: 32px;
      padding: 0 0 0 0;
      width: 32px;
    }

    .colab-df-convert:hover {
      background-color: #E2EBFA;
      box-shadow: 0px 1px 2px rgba(60, 64, 67, 0.3), 0px 1px 3px 1px rgba(60, 64, 67, 0.15);
      fill: #174EA6;
    }

    .colab-df-buttons div {
      margin-bottom: 4px;
    }

    [theme=dark] .colab-df-convert {
      background-color: #3B4455;
      fill: #D2E3FC;
    }

    [theme=dark] .colab-df-convert:hover {
      background-color: #434B5C;
      box-shadow: 0px 1px 3px 1px rgba(0, 0, 0, 0.15);
      filter: drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.3));
      fill: #FFFFFF;
    }
  </style>

    <script>
      const buttonEl =
        document.querySelector('#df-0ca7454b-2aa4-4c35-a334-defc245de94b button.colab-df-convert');
      buttonEl.style.display =
        google.colab.kernel.accessAllowed ? 'block' : 'none';

      async function convertToInteractive(key) {
        const element = document.querySelector('#df-0ca7454b-2aa4-4c35-a334-defc245de94b');
        const dataTable =
          await google.colab.kernel.invokeFunction('convertToInteractive',
                                                    [key], {});
        if (!dataTable) return;

        const docLinkHtml = 'Like what you see? Visit the ' +
          '<a target="_blank" href=https://colab.research.google.com/notebooks/data_table.ipynb>data table notebook</a>'
          + ' to learn more about interactive tables.';
        element.innerHTML = '';
        dataTable['output_type'] = 'display_data';
        await google.colab.output.renderOutput(dataTable, element);
        const docLink = document.createElement('div');
        docLink.innerHTML = docLinkHtml;
        element.appendChild(docLink);
      }
    </script>
  </div>


    </div>
  </div>




## 10. Висновки

Базова трансформерна модель XLM-RoBERTa демонструє якість, близьку до сильних TF-IDF підходів на внутрішньорозподільному тесті human проти gemini_generation. Це означає, що для цієї постановки значна частина сигналу вже доступна через поверхневі лексичні ознаки.

Водночас трансформерна модель має кращі передумови для узагальнення: вона враховує контекстні зв’язки між токенами, стабільніше працює зі складнішими прикладами та менш прямо залежить від окремих слів або фраз.

Найскладнішим випадком залишається gemini_humanized. Частина таких AI-текстів отримує низьке значення P(AI) і переходить до класу human. Це підтверджує, що олюднення стилю є суттєвою проблемою для автоматичного виявлення AI-текстів і потребує окремих методів підсилення: довшого контекстного вікна, аналізу повного тексту або спеціального навчання на таких прикладах.

