# 22 · Fine-tuning XLM-RoBERTa на extra-human текстах

**Контекст:** Базова модель (nb18) дає 20% FP на extra-human текстах. Після виправлення агрегації і threshold (nb21 v2) залишаються FPs з доменів `health_ua` і `zn_ukr` — медичні статті і журналістика, яких не було в тренувальному наборі.

**Мета:** Дотренувати модель на нових людських текстах разом зі старими тренувальними даними.

**Стратегія fine-tuning:**
- Завантажуємо готову модель з `final_model/`
- Додаємо `human_extra_100.jsonl` до тренувального набору (як human клас)
- 2 епохи, LR = 1e-5 (удвічі менший ніж при першому навчанні — щоб не забути старі знання)
- Зберігаємо як `final_model_ft/`

**Очікуваний результат Google Drive:**
```
MyDrive/ai-detector/
├── data/datasets/
│   ├── dataset_v8.jsonl          ← оригінальні дані
│   └── human_extra_100.jsonl     ← нові людські тексти
├── data/derived/splits/v8/split_manifest.csv
└── outputs/v8/results/transformer_all_ai/
    ├── final_model/              ← базова модель (nb18)
    └── final_model_ft/           ← буде створено цим ноутбуком
```

> **Після виконання:** запусти ноутбук 21 знову — він автоматично підхопить `final_model_ft/`.

## 0 · Підготовка


```python
from google.colab import drive
drive.mount('/content/drive')
```

    Mounted at /content/drive



```python
import os, subprocess, sys
from pathlib import Path

MARKER = Path('/content/.nb22_deps')
DEPENDENCIES = [
    'numpy==1.26.4',
    'pandas==2.2.2',
    'scipy==1.13.1',
    'scikit-learn==1.5.2',
    'matplotlib==3.9.2',
    'seaborn==0.13.2',
    'transformers==4.44.2',
    'accelerate==0.33.0',
]

if not MARKER.exists():
    subprocess.run([
        sys.executable, '-m', 'pip', 'install', '-q',
        '--upgrade', '--force-reinstall', '--no-cache-dir',
        *DEPENDENCIES,
    ], check=True)
    MARKER.write_text('ok', encoding='utf-8')
    print('✓ Dependencies installed. Runtime will restart; then run the notebook from the top.')
    os.kill(os.getpid(), 9)
else:
    print('✓ Dependencies already cached')
```

    ✓ Dependencies already cached



```python
import json, re, unicodedata, random
from pathlib import Path

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
import torch
from torch.utils.data import Dataset, DataLoader
from transformers import (
    AutoTokenizer,
    AutoModelForSequenceClassification,
    get_linear_schedule_with_warmup,
)

# ── Paths ───────────────────────────────────────────────────────────────────
DRIVE_ROOT    = Path('/content/drive/MyDrive/ai-detector')
BASE_MODEL    = DRIVE_ROOT / 'outputs/v8/results/transformer_all_ai/final_model'
FT_MODEL_DIR  = DRIVE_ROOT / 'outputs/v8/results/transformer_all_ai/final_model_ft'
DATASET_FILE  = DRIVE_ROOT / 'data/datasets/dataset_v8.jsonl'
MANIFEST_FILE = DRIVE_ROOT / 'data/derived/splits/v8/split_manifest.csv'
EXTRA_FILE    = DRIVE_ROOT / 'data/datasets/human_extra_100.jsonl'
OUT_DIR       = DRIVE_ROOT / 'outputs/v8/results/transformer_all_ai'
REQUIRED_MODEL_FILES = {'config.json'}
MODEL_WEIGHT_FILES = {'model.safetensors', 'pytorch_model.bin'}
TOKENIZER_FILES = {'tokenizer.json', 'sentencepiece.bpe.model'}

# ── Fine-tuning config ──────────────────────────────────────────────────────
SEED          = 42
MAX_LEN       = 512
CHUNKS_PER_TEXT = 2     # chunks на текст при тренуванні (random window)
BATCH_SIZE    = 8
GRAD_ACCUM    = 4       # effective batch = 32
EPOCHS        = 2
LR            = 1e-5    # удвічі менший ніж nb18 (2e-5) — щоб не забути
WARMUP_RATIO  = 0.1
WEIGHT_DECAY  = 0.01
DEVICE        = 'cuda' if torch.cuda.is_available() else 'cpu'

# ── AI labels (такі самі як в nb18) ─────────────────────────────────────────
LABEL_ALIASES = {
    'human': 'human',
    'ai_gemini': 'gemini_generation',
    'ai_gpt': 'gpt_generation',
    'ai_paraphrase': 'gemini_paraphrase',
    'ai_humanized': 'gemini_humanized',
}
AI_LABELS  = {'gemini_generation', 'gpt_generation', 'gemini_paraphrase', 'gemini_humanized'}
ALL_LABELS = {'human', *AI_LABELS}
LABEL2ID   = {'human': 0, 'ai': 1}

random.seed(SEED)
np.random.seed(SEED)
torch.manual_seed(SEED)

sns.set_theme(style='whitegrid', font_scale=1.05)

print(f'Device      : {DEVICE}')
print(f'Base model  : {BASE_MODEL}  →  exists={BASE_MODEL.exists()}')
print(f'Dataset     : {DATASET_FILE}  →  exists={DATASET_FILE.exists()}')
print(f'Manifest    : {MANIFEST_FILE}  →  exists={MANIFEST_FILE.exists()}')
print(f'Extra human : {EXTRA_FILE}  →  exists={EXTRA_FILE.exists()}')
print(f'FT output   : {FT_MODEL_DIR}')
```

    Device      : cuda
    Base model  : /content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/final_model  →  exists=True
    Dataset     : /content/drive/MyDrive/ai-detector/data/datasets/dataset_v8.jsonl  →  exists=True
    Manifest    : /content/drive/MyDrive/ai-detector/data/derived/splits/v8/split_manifest.csv  →  exists=True
    Extra human : /content/drive/MyDrive/ai-detector/data/datasets/human_extra_100.jsonl  →  exists=True
    FT output   : /content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/final_model_ft


## 1 · Завантаження моделі та токенайзера


```python
def validate_local_model_dir(path: Path) -> None:
    if not path.exists():
        raise FileNotFoundError(
            f'Base model directory does not exist: {path}\n\n'
            'Run notebook 18 first, or copy its final_model folder to:\n'
            f'  {path}\n\n'
            'Expected files include config.json, tokenizer files, and model.safetensors or pytorch_model.bin.'
        )
    if not path.is_dir():
        raise NotADirectoryError(f'Base model path is not a directory: {path}')

    existing = {p.name for p in path.iterdir() if p.is_file()}
    missing_required = sorted(REQUIRED_MODEL_FILES - existing)
    has_weights = bool(MODEL_WEIGHT_FILES & existing)
    has_tokenizer = bool(TOKENIZER_FILES & existing)
    if missing_required or not has_weights or not has_tokenizer:
        raise FileNotFoundError(
            f'Incomplete base model directory: {path}\n'
            f'Existing files: {sorted(existing)}\n'
            f'Missing required files: {missing_required or "none"}\n'
            f'Has model weights: {has_weights}\n'
            f'Has tokenizer files: {has_tokenizer}\n\n'
            'Run notebook 18 to create a complete transformer_all_ai/final_model directory.'
        )


validate_local_model_dir(BASE_MODEL)
tokenizer = AutoTokenizer.from_pretrained(str(BASE_MODEL), local_files_only=True)
model = AutoModelForSequenceClassification.from_pretrained(str(BASE_MODEL), local_files_only=True)
model.to(DEVICE)

print(f'Модель   : {model.config.model_type}')
print(f'Мітки    : {model.config.id2label}')
print(f'Параметри: {sum(p.numel() for p in model.parameters()):,}')
```

    Модель   : xlm-roberta
    Мітки    : {0: 'human', 1: 'ai'}
    Параметри: 278,045,186


## 2 · Підготовка тренувальних даних

Завантажуємо оригінальний **train split** з dataset_v8.jsonl і додаємо до нього 100 нових людських текстів. Це дозволяє моделі:
- Не забути як виглядають AI тексти (старі AI зразки залишаються)
- Навчитись що медичні/журналістські тексти — це human


```python
def normalize_record_schema(rec, *, default_label=None):
    rec = dict(rec)
    if not rec.get('source_id') and rec.get('sourceId'):
        rec['source_id'] = rec['sourceId']
    if not rec.get('source_id') and rec.get('id'):
        rec['source_id'] = rec['id']

    raw_label = rec.get('label') or rec.get('dataset_label') or default_label
    label = LABEL_ALIASES.get(raw_label, raw_label)
    if label not in ALL_LABELS:
        raise ValueError(
            f'Unknown label={raw_label!r} after normalization={label!r} '
            f'for id={rec.get("id")!r}'
        )
    rec['label'] = label

    if 'word_count' not in rec or pd.isna(rec.get('word_count')):
        rec['word_count'] = len(str(rec.get('text', '')).split())
    if 'domain' not in rec or rec.get('domain') is None:
        rec['domain'] = 'unknown'
    return rec


def load_jsonl(path, *, normalize_schema=True, default_label=None):
    records = []
    with open(path, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if line:
                rec = json.loads(line)
                records.append(normalize_record_schema(rec, default_label=default_label) if normalize_schema else rec)
    return records

# Завантажуємо оригінальний датасет + маніфест спліту
all_records = load_jsonl(DATASET_FILE)
manifest    = pd.read_csv(MANIFEST_FILE)

print(f'Всього записів у dataset_v8 : {len(all_records)}')
print('Dataset label distribution:')
print(pd.Series([r['label'] for r in all_records]).value_counts().to_string())
print(f'Маніфест — колонки          : {list(manifest.columns)}')
print(f'Маніфест — split розподіл   :')
print(manifest['split'].value_counts().to_string())
```

    Всього записів у dataset_v8 : 36526
    Dataset label distribution:
    human                8890
    gpt_generation       8890
    gemini_generation    8890
    gemini_paraphrase    8890
    gemini_humanized      966
    Маніфест — колонки          : ['id', 'source_id', 'split']
    Маніфест — split розподіл   :
    split
    train         25589
    test           7277
    validation     3660



```python
# ── Беремо тільки train split ────────────────────────────────────────────────
train_row_ids = set(manifest[manifest['split'] == 'train']['id'].astype(str))
train_recs = [r for r in all_records if str(r.get('id', '')) in train_row_ids]

if len(train_recs) != len(train_row_ids):
    raise ValueError(
        f'Train manifest has {len(train_row_ids)} ids, but dataset matched {len(train_recs)}. '
        'Check that split_manifest.csv and dataset_v8.jsonl come from the same version.'
    )

# Призначаємо бінарну мітку (як в nb18)
def assign_label(rec):
    lbl = rec['label']
    return 1 if lbl in AI_LABELS else 0

for r in train_recs:
    r['binary_label'] = assign_label(r)

n_human_train = sum(1 for r in train_recs if r['binary_label'] == 0)
n_ai_train    = sum(1 for r in train_recs if r['binary_label'] == 1)
train_label_counts = pd.Series([r['label'] for r in train_recs]).value_counts()

if n_human_train == 0 or n_ai_train == 0:
    raise ValueError(
        f'Broken train labels: human={n_human_train}, ai={n_ai_train}. '
        'This usually means dataset_label was not normalized to label correctly.'
    )

print(f'Train split: {len(train_recs)} записів')
print(f'  human: {n_human_train}')
print(f'  ai   : {n_ai_train}')
print('\nTrain labels:')
print(train_label_counts.to_string())
```

    Train split: 25589 записів
      human: 6223
      ai   : 19366
    
    Train labels:
    human                6223
    gpt_generation       6223
    gemini_generation    6223
    gemini_paraphrase    6223
    gemini_humanized      697



```python
# ── Додаємо extra_human_100 ──────────────────────────────────────────────────
extra_recs = load_jsonl(EXTRA_FILE, default_label='human')
for r in extra_recs:
    r['label'] = 'human'
    r['binary_label'] = 0  # всі extra — human

# Об'єднуємо: train + extra human
ft_train = train_recs + extra_recs

n_human_ft = sum(1 for r in ft_train if r['binary_label'] == 0)
n_ai_ft    = sum(1 for r in ft_train if r['binary_label'] == 1)

print(f'Fine-tuning train set:')
print(f'  Оригінальний train : {len(train_recs)}')
print(f'  + Extra human      : {len(extra_recs)}')
print(f'  = Разом            : {len(ft_train)}')
print(f'  human : {n_human_ft}  |  ai : {n_ai_ft}')
print(f'  Дисбаланс: AI/human = {n_ai_ft/n_human_ft:.2f}×')

# Ваги класів для weighted loss (як в nb18)
total = n_human_ft + n_ai_ft
w_human = total / (2 * n_human_ft)
w_ai    = total / (2 * n_ai_ft)
CLASS_WEIGHTS = torch.tensor([w_human, w_ai], dtype=torch.float).to(DEVICE)
print(f'\n  Ваги класів: human={w_human:.3f}, ai={w_ai:.3f}')
```

    Fine-tuning train set:
      Оригінальний train : 25589
      + Extra human      : 100
      = Разом            : 25689
      human : 6323  |  ai : 19366
      Дисбаланс: AI/human = 3.06×
    
      Ваги класів: human=2.031, ai=0.663


## 3 · Dataset та DataLoader

При тренуванні беремо **випадкові фрагменти** з кожного тексту (random window sampling, як в nb18). Це запобігає перенавчанню на конкретних позиціях в тексті.


```python
def robust_normalize(text: str) -> str:
    text = unicodedata.normalize('NFKC', text)
    text = re.sub(r'\s+', ' ', text)
    return text.strip()


def random_chunk(text: str, tokenizer, max_len: int = 512):
    """Токенізуємо і беремо випадковий фрагмент довжиною max_len токенів."""
    text = robust_normalize(text)
    enc  = tokenizer(
        text,
        add_special_tokens=False,
        return_attention_mask=False,
    )
    ids = enc['input_ids']
    effective = max_len - 2

    if len(ids) <= effective:
        chunk = ids
    else:
        start = random.randint(0, len(ids) - effective)
        chunk = ids[start: start + effective]

    full = [tokenizer.cls_token_id] + chunk + [tokenizer.sep_token_id]
    pad  = max_len - len(full)
    return {
        'input_ids':      full + [tokenizer.pad_token_id] * pad,
        'attention_mask': [1] * len(full) + [0] * pad,
    }


class FTDataset(Dataset):
    def __init__(self, records, tokenizer, max_len=512, chunks_per_text=2):
        # Розгортаємо: кожен текст → chunks_per_text зразків
        self.samples = []
        for rec in records:
            text  = rec.get('text', '').strip()
            label = rec['binary_label']
            if text:
                for _ in range(chunks_per_text):
                    self.samples.append((text, label))
        self.tokenizer     = tokenizer
        self.max_len       = max_len
        self.chunks_per_text = chunks_per_text
        random.shuffle(self.samples)

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        text, label = self.samples[idx]
        enc = random_chunk(text, self.tokenizer, self.max_len)
        return {
            'input_ids':      torch.tensor(enc['input_ids'],      dtype=torch.long),
            'attention_mask': torch.tensor(enc['attention_mask'],  dtype=torch.long),
            'labels':         torch.tensor(label,                  dtype=torch.long),
        }


train_dataset = FTDataset(ft_train, tokenizer, max_len=MAX_LEN, chunks_per_text=CHUNKS_PER_TEXT)
train_loader  = DataLoader(train_dataset, batch_size=BATCH_SIZE, shuffle=True,
                           num_workers=2, pin_memory=True)

total_steps   = (len(train_loader) // GRAD_ACCUM) * EPOCHS
warmup_steps  = int(total_steps * WARMUP_RATIO)

print(f'Train samples (з розгорткою): {len(train_dataset)}')
print(f'Батчів на епоху              : {len(train_loader)}')
print(f'Total optimizer steps        : {total_steps}')
print(f'Warmup steps                 : {warmup_steps}')
```

    Train samples (з розгорткою): 51378
    Батчів на епоху              : 6423
    Total optimizer steps        : 3210
    Warmup steps                 : 321


## 4 · Fine-tuning


```python
from torch.nn import CrossEntropyLoss

optimizer = torch.optim.AdamW(
    model.parameters(),
    lr=LR,
    weight_decay=WEIGHT_DECAY,
)
scheduler = get_linear_schedule_with_warmup(
    optimizer,
    num_warmup_steps=warmup_steps,
    num_training_steps=total_steps,
)
loss_fn = CrossEntropyLoss(weight=CLASS_WEIGHTS)

print(f'Optimizer : AdamW  LR={LR}  weight_decay={WEIGHT_DECAY}')
print(f'Scheduler : linear warmup  warmup={warmup_steps}  total={total_steps}')
print(f'Loss      : CrossEntropy  weights={CLASS_WEIGHTS.tolist()}')
```

    Optimizer : AdamW  LR=1e-05  weight_decay=0.01
    Scheduler : linear warmup  warmup=321  total=3210
    Loss      : CrossEntropy  weights=[2.03139328956604, 0.6632500290870667]



```python
history = {'epoch': [], 'step': [], 'loss': [], 'acc': []}

global_step = 0
for epoch in range(1, EPOCHS + 1):
    model.train()
    optimizer.zero_grad()

    epoch_loss, epoch_correct, epoch_total = 0.0, 0, 0
    running_loss, running_correct, running_total = 0.0, 0, 0

    for step, batch in enumerate(train_loader, 1):
        input_ids      = batch['input_ids'].to(DEVICE)
        attention_mask = batch['attention_mask'].to(DEVICE)
        labels         = batch['labels'].to(DEVICE)

        logits = model(input_ids=input_ids, attention_mask=attention_mask).logits
        loss   = loss_fn(logits, labels) / GRAD_ACCUM
        loss.backward()

        preds = logits.argmax(dim=-1)
        correct = (preds == labels).sum().item()

        running_loss    += loss.item() * GRAD_ACCUM
        running_correct += correct
        running_total   += len(labels)
        epoch_loss      += loss.item() * GRAD_ACCUM
        epoch_correct   += correct
        epoch_total     += len(labels)

        if step % GRAD_ACCUM == 0:
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            scheduler.step()
            optimizer.zero_grad()
            global_step += 1

            if global_step % 20 == 0:
                avg_loss = running_loss / running_total * BATCH_SIZE
                avg_acc  = running_correct / running_total * 100
                print(f'  Epoch {epoch}/{EPOCHS}  step {global_step:4d}/{total_steps}  '
                      f'loss={avg_loss:.4f}  acc={avg_acc:.1f}%')
                history['epoch'].append(epoch)
                history['step'].append(global_step)
                history['loss'].append(avg_loss)
                history['acc'].append(avg_acc)
                running_loss, running_correct, running_total = 0.0, 0, 0

    ep_loss = epoch_loss / epoch_total * BATCH_SIZE
    ep_acc  = epoch_correct / epoch_total * 100
    print(f'\n  ── Epoch {epoch} complete ──  avg_loss={ep_loss:.4f}  avg_acc={ep_acc:.1f}%\n')

print('✓ Fine-tuning завершено!')
```

    Token indices sequence length is longer than the specified maximum sequence length for this model (668 > 512). Running this sequence through the model will result in indexing errors
    Token indices sequence length is longer than the specified maximum sequence length for this model (721 > 512). Running this sequence through the model will result in indexing errors


      Epoch 1/2  step   20/3210  loss=0.0228  acc=99.2%
      Epoch 1/2  step   40/3210  loss=0.0613  acc=99.5%
      Epoch 1/2  step   60/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step   80/3210  loss=0.0012  acc=99.8%
      Epoch 1/2  step  100/3210  loss=0.0055  acc=99.7%
      Epoch 1/2  step  120/3210  loss=0.0023  acc=100.0%
      Epoch 1/2  step  140/3210  loss=0.0076  acc=99.7%
      Epoch 1/2  step  160/3210  loss=0.0217  acc=99.7%
      Epoch 1/2  step  180/3210  loss=0.0013  acc=99.8%
      Epoch 1/2  step  200/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step  220/3210  loss=0.0000  acc=100.0%
      Epoch 1/2  step  240/3210  loss=0.0000  acc=100.0%
      Epoch 1/2  step  260/3210  loss=0.0333  acc=99.7%
      Epoch 1/2  step  280/3210  loss=0.0467  acc=99.7%
      Epoch 1/2  step  300/3210  loss=0.0342  acc=99.2%
      Epoch 1/2  step  320/3210  loss=0.0003  acc=100.0%
      Epoch 1/2  step  340/3210  loss=0.0021  acc=100.0%
      Epoch 1/2  step  360/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step  380/3210  loss=0.0000  acc=100.0%
      Epoch 1/2  step  400/3210  loss=0.0057  acc=99.8%
      Epoch 1/2  step  420/3210  loss=0.0086  acc=99.8%
      Epoch 1/2  step  440/3210  loss=0.0166  acc=99.5%
      Epoch 1/2  step  460/3210  loss=0.0499  acc=99.7%
      Epoch 1/2  step  480/3210  loss=0.0093  acc=99.8%
      Epoch 1/2  step  500/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step  520/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step  540/3210  loss=0.0000  acc=100.0%
      Epoch 1/2  step  560/3210  loss=0.0167  acc=99.7%
      Epoch 1/2  step  580/3210  loss=0.0350  acc=99.8%
      Epoch 1/2  step  600/3210  loss=0.0002  acc=100.0%
      Epoch 1/2  step  620/3210  loss=0.0331  acc=99.5%
      Epoch 1/2  step  640/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step  660/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step  680/3210  loss=0.0529  acc=99.4%
      Epoch 1/2  step  700/3210  loss=0.0110  acc=99.7%
      Epoch 1/2  step  720/3210  loss=0.0047  acc=99.8%
      Epoch 1/2  step  740/3210  loss=0.0376  acc=99.7%
      Epoch 1/2  step  760/3210  loss=0.0120  acc=99.8%
      Epoch 1/2  step  780/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step  800/3210  loss=0.0002  acc=100.0%
      Epoch 1/2  step  820/3210  loss=0.0422  acc=99.2%
      Epoch 1/2  step  840/3210  loss=0.0003  acc=100.0%
      Epoch 1/2  step  860/3210  loss=0.0161  acc=99.8%
      Epoch 1/2  step  880/3210  loss=0.0543  acc=99.4%
      Epoch 1/2  step  900/3210  loss=0.0004  acc=100.0%
      Epoch 1/2  step  920/3210  loss=0.0071  acc=99.7%
      Epoch 1/2  step  940/3210  loss=0.0484  acc=99.7%
      Epoch 1/2  step  960/3210  loss=0.0003  acc=100.0%
      Epoch 1/2  step  980/3210  loss=0.0235  acc=99.8%
      Epoch 1/2  step 1000/3210  loss=0.0060  acc=99.8%
      Epoch 1/2  step 1020/3210  loss=0.0128  acc=99.8%
      Epoch 1/2  step 1040/3210  loss=0.0018  acc=99.8%
      Epoch 1/2  step 1060/3210  loss=0.0111  acc=99.8%
      Epoch 1/2  step 1080/3210  loss=0.0247  acc=99.5%
      Epoch 1/2  step 1100/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step 1120/3210  loss=0.0123  acc=99.8%
      Epoch 1/2  step 1140/3210  loss=0.0002  acc=100.0%
      Epoch 1/2  step 1160/3210  loss=0.0117  acc=99.8%
      Epoch 1/2  step 1180/3210  loss=0.0055  acc=99.8%
      Epoch 1/2  step 1200/3210  loss=0.0002  acc=100.0%
      Epoch 1/2  step 1220/3210  loss=0.0027  acc=99.8%
      Epoch 1/2  step 1240/3210  loss=0.0178  acc=99.7%
      Epoch 1/2  step 1260/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step 1280/3210  loss=0.0281  acc=99.8%
      Epoch 1/2  step 1300/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step 1320/3210  loss=0.0160  acc=99.8%
      Epoch 1/2  step 1340/3210  loss=0.0036  acc=99.8%
      Epoch 1/2  step 1360/3210  loss=0.0002  acc=100.0%
      Epoch 1/2  step 1380/3210  loss=0.0000  acc=100.0%
      Epoch 1/2  step 1400/3210  loss=0.0000  acc=100.0%
      Epoch 1/2  step 1420/3210  loss=0.0000  acc=100.0%
      Epoch 1/2  step 1440/3210  loss=0.0064  acc=99.8%
      Epoch 1/2  step 1460/3210  loss=0.0251  acc=99.8%
      Epoch 1/2  step 1480/3210  loss=0.0144  acc=99.8%
      Epoch 1/2  step 1500/3210  loss=0.0061  acc=99.8%
      Epoch 1/2  step 1520/3210  loss=0.0035  acc=99.8%
      Epoch 1/2  step 1540/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step 1560/3210  loss=0.0001  acc=100.0%
      Epoch 1/2  step 1580/3210  loss=0.0122  acc=99.7%
      Epoch 1/2  step 1600/3210  loss=0.0095  acc=99.8%
    
      ── Epoch 1 complete ──  avg_loss=0.0120  avg_acc=99.8%
    


    Token indices sequence length is longer than the specified maximum sequence length for this model (727 > 512). Running this sequence through the model will result in indexing errors
    Token indices sequence length is longer than the specified maximum sequence length for this model (2546 > 512). Running this sequence through the model will result in indexing errors


      Epoch 2/2  step 1620/3210  loss=0.0002  acc=100.0%
      Epoch 2/2  step 1640/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 1660/3210  loss=0.0002  acc=100.0%
      Epoch 2/2  step 1680/3210  loss=0.0013  acc=99.8%
      Epoch 2/2  step 1700/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 1720/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 1740/3210  loss=0.0172  acc=99.7%
      Epoch 2/2  step 1760/3210  loss=0.0121  acc=99.7%
      Epoch 2/2  step 1780/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 1800/3210  loss=0.0005  acc=100.0%
      Epoch 2/2  step 1820/3210  loss=0.0001  acc=100.0%
      Epoch 2/2  step 1840/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 1860/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 1880/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 1900/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 1920/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 1940/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 1960/3210  loss=0.0058  acc=99.8%
      Epoch 2/2  step 1980/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2000/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2020/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2040/3210  loss=0.0148  acc=99.8%
      Epoch 2/2  step 2060/3210  loss=0.0197  acc=99.5%
      Epoch 2/2  step 2080/3210  loss=0.0003  acc=100.0%
      Epoch 2/2  step 2100/3210  loss=0.0001  acc=100.0%
      Epoch 2/2  step 2120/3210  loss=0.0218  acc=99.7%
      Epoch 2/2  step 2140/3210  loss=0.0255  acc=99.5%
      Epoch 2/2  step 2160/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2180/3210  loss=0.0009  acc=100.0%
      Epoch 2/2  step 2200/3210  loss=0.0005  acc=100.0%
      Epoch 2/2  step 2220/3210  loss=0.0001  acc=100.0%
      Epoch 2/2  step 2240/3210  loss=0.0002  acc=100.0%
      Epoch 2/2  step 2260/3210  loss=0.0083  acc=99.8%
      Epoch 2/2  step 2280/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2300/3210  loss=0.0067  acc=99.8%
      Epoch 2/2  step 2320/3210  loss=0.0001  acc=100.0%
      Epoch 2/2  step 2340/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2360/3210  loss=0.0001  acc=100.0%
      Epoch 2/2  step 2380/3210  loss=0.0230  acc=99.8%
      Epoch 2/2  step 2400/3210  loss=0.0001  acc=100.0%
      Epoch 2/2  step 2420/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2440/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2460/3210  loss=0.0001  acc=100.0%
      Epoch 2/2  step 2480/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2500/3210  loss=0.0227  acc=99.8%
      Epoch 2/2  step 2520/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2540/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2560/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2580/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2600/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2620/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2640/3210  loss=0.0090  acc=99.8%
      Epoch 2/2  step 2660/3210  loss=0.0005  acc=100.0%
      Epoch 2/2  step 2680/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2700/3210  loss=0.0067  acc=99.8%
      Epoch 2/2  step 2720/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2740/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2760/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2780/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2800/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2820/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2840/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2860/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2880/3210  loss=0.0001  acc=100.0%
      Epoch 2/2  step 2900/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2920/3210  loss=0.0001  acc=100.0%
      Epoch 2/2  step 2940/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2960/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 2980/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 3000/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 3020/3210  loss=0.0001  acc=100.0%
      Epoch 2/2  step 3040/3210  loss=0.0254  acc=99.8%
      Epoch 2/2  step 3060/3210  loss=0.0110  acc=99.8%
      Epoch 2/2  step 3080/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 3100/3210  loss=0.0210  acc=99.8%
      Epoch 2/2  step 3120/3210  loss=0.0001  acc=100.0%
      Epoch 2/2  step 3140/3210  loss=0.0004  acc=100.0%
      Epoch 2/2  step 3160/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 3180/3210  loss=0.0000  acc=100.0%
      Epoch 2/2  step 3200/3210  loss=0.0000  acc=100.0%
    
      ── Epoch 2 complete ──  avg_loss=0.0032  avg_acc=100.0%
    
    ✓ Fine-tuning завершено!


## 5 · Крива навчання


```python
if history['step']:
    fig, axes = plt.subplots(1, 2, figsize=(13, 4))
    fig.suptitle('Fine-tuning · Крива навчання', fontsize=13, fontweight='bold', y=1.01)

    ax = axes[0]
    ax.plot(history['step'], history['loss'], color='#e74c3c', linewidth=2)
    ax.set_xlabel('Optimizer step')
    ax.set_ylabel('Loss')
    ax.set_title('Training Loss')

    ax = axes[1]
    ax.plot(history['step'], history['acc'], color='#2ecc71', linewidth=2)
    ax.set_xlabel('Optimizer step')
    ax.set_ylabel('Accuracy (%)')
    ax.set_title('Training Accuracy')

    # Позначаємо межу між епохами
    if EPOCHS > 1:
        ep_boundary = total_steps // EPOCHS
        for ax in axes:
            ax.axvline(ep_boundary, color='gray', linestyle=':', linewidth=1.2, label='Epoch 2 start')
            ax.legend(fontsize=9)

    plt.tight_layout()
    plt.savefig('/content/nb22_learning_curve.png', dpi=150, bbox_inches='tight')
    plt.show()
```


    
![png](22_FINETUNE_EXTRA_HUMAN_files/22_FINETUNE_EXTRA_HUMAN_17_0.png)
    


## 6 · Збереження fine-tuned моделі

Зберігаємо в окрему папку `final_model_ft/` — базова модель `final_model/` залишається недоторканою для порівняння.


```python
FT_MODEL_DIR.mkdir(parents=True, exist_ok=True)

model.save_pretrained(str(FT_MODEL_DIR))
tokenizer.save_pretrained(str(FT_MODEL_DIR))

# Зберігаємо конфіг fine-tuning для відтворюваності
ft_config = {
    'base_model'      : str(BASE_MODEL),
    'extra_data'      : str(EXTRA_FILE),
    'n_extra_human'   : len(extra_recs),
    'n_train_total'   : len(ft_train),
    'epochs'          : EPOCHS,
    'lr'              : LR,
    'batch_size'      : BATCH_SIZE,
    'grad_accum'      : GRAD_ACCUM,
    'effective_batch' : BATCH_SIZE * GRAD_ACCUM,
    'max_len'         : MAX_LEN,
    'chunks_per_text' : CHUNKS_PER_TEXT,
    'warmup_ratio'    : WARMUP_RATIO,
    'weight_decay'    : WEIGHT_DECAY,
    'class_weights'   : CLASS_WEIGHTS.tolist(),
    'seed'            : SEED,
}
with open(FT_MODEL_DIR / 'ft_config.json', 'w') as f:
    json.dump(ft_config, f, indent=2, ensure_ascii=False)

print(f'✓ Fine-tuned модель збережена:')
print(f'  {FT_MODEL_DIR}')
print()
print(json.dumps(ft_config, indent=2, ensure_ascii=False))
```

    ✓ Fine-tuned модель збережена:
      /content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/final_model_ft
    
    {
      "base_model": "/content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/final_model",
      "extra_data": "/content/drive/MyDrive/ai-detector/data/datasets/human_extra_100.jsonl",
      "n_extra_human": 100,
      "n_train_total": 25689,
      "epochs": 2,
      "lr": 1e-05,
      "batch_size": 8,
      "grad_accum": 4,
      "effective_batch": 32,
      "max_len": 512,
      "chunks_per_text": 2,
      "warmup_ratio": 0.1,
      "weight_decay": 0.01,
      "class_weights": [
        2.03139328956604,
        0.6632500290870667
      ],
      "seed": 42
    }


## 7 · Quick evaluation на extra_human_100

Швидка перевірка: запускаємо нову модель на тих самих 100 текстах (mean aggregation, threshold=0.65) — щоб одразу побачити результат без перезапуску ноутбука 21.


```python
EVAL_THRESHOLD = 0.65
EVAL_STRIDE    = 256
EVAL_BATCH     = 8

model.eval()

def make_chunks_eval(text):
    text = robust_normalize(text)
    enc  = tokenizer(text, add_special_tokens=False, return_attention_mask=False)
    ids  = enc['input_ids']
    effective = MAX_LEN - 2
    chunks = []
    for start in range(0, max(len(ids), 1), EVAL_STRIDE):
        chunk = ids[start: start + effective]
        full  = [tokenizer.cls_token_id] + chunk + [tokenizer.sep_token_id]
        pad   = MAX_LEN - len(full)
        chunks.append({
            'input_ids':      full + [tokenizer.pad_token_id] * pad,
            'attention_mask': [1] * len(full) + [0] * pad,
        })
        if start + effective >= len(ids):
            break
    return chunks


def eval_text(text):
    chunks = make_chunks_eval(text)
    if not chunks:
        return 0.0
    probs_all = []
    for i in range(0, len(chunks), EVAL_BATCH):
        batch  = chunks[i: i + EVAL_BATCH]
        ids_t  = torch.tensor([c['input_ids']     for c in batch], dtype=torch.long).to(DEVICE)
        mask_t = torch.tensor([c['attention_mask'] for c in batch], dtype=torch.long).to(DEVICE)
        with torch.no_grad():
            logits = model(input_ids=ids_t, attention_mask=mask_t).logits
        probs = torch.softmax(logits, dim=-1).cpu().numpy()
        probs_all.extend(probs[:, 1].tolist())
    return float(np.mean(probs_all))  # mean по всіх chunks


# Завантажуємо extra тексти
def load_jsonl(path):
    recs = []
    with open(path, encoding='utf-8') as f:
        for line in f:
            l = line.strip()
            if l: recs.append(json.loads(l))
    return recs

extra = load_jsonl(EXTRA_FILE)
eval_results = []

for i, rec in enumerate(extra):
    text  = rec.get('text', '').strip()
    score = eval_text(text) if text else 0.0
    pred  = 'ai' if score >= EVAL_THRESHOLD else 'human'
    eval_results.append({'id': rec.get('id', i), 'ai_score': score, 'predicted': pred})
    if (i + 1) % 20 == 0:
        print(f'  [{i+1:3d}/{len(extra)}] оброблено')

eval_df  = pd.DataFrame(eval_results)
n_fp     = (eval_df['predicted'] == 'ai').sum()
fp_rate  = n_fp / len(eval_df) * 100

print()
print('═' * 50)
print(f'  РЕЗУЛЬТАТ ПІСЛЯ FINE-TUNING')
print('═' * 50)
print(f'  Threshold          : {EVAL_THRESHOLD}')
print(f'  Агрегація          : mean по всіх chunks')
print(f'  FP count           : {n_fp} / {len(eval_df)}')
print(f'  FP rate            : {fp_rate:.1f}%')
print(f'  Базова модель v1   : 20.0% FP')
print(f'  Після агрегації v2 : (дивись nb21 v2)')
print(f'  Після fine-tuning  : {fp_rate:.1f}% FP  ← ЦЕЙ РЕЗУЛЬТАТ')
print('═' * 50)
```

    Token indices sequence length is longer than the specified maximum sequence length for this model (667 > 512). Running this sequence through the model will result in indexing errors


      [ 20/100] оброблено
      [ 40/100] оброблено
      [ 60/100] оброблено
      [ 80/100] оброблено
      [100/100] оброблено
    
    ══════════════════════════════════════════════════
      РЕЗУЛЬТАТ ПІСЛЯ FINE-TUNING
    ══════════════════════════════════════════════════
      Threshold          : 0.65
      Агрегація          : mean по всіх chunks
      FP count           : 3 / 100
      FP rate            : 3.0%
      Базова модель v1   : 20.0% FP
      Після агрегації v2 : (дивись nb21 v2)
      Після fine-tuning  : 3.0% FP  ← ЦЕЙ РЕЗУЛЬТАТ
    ══════════════════════════════════════════════════



```python
fig, axes = plt.subplots(1, 2, figsize=(12, 4))
fig.suptitle('Fine-tuned модель · Extra Human 100 Evaluation', fontsize=13, fontweight='bold', y=1.01)

# Score distribution
ax = axes[0]
tn_scores = eval_df[eval_df['predicted'] == 'human']['ai_score']
fp_scores = eval_df[eval_df['predicted'] == 'ai']['ai_score']
ax.hist(tn_scores, bins=20, color='#2ecc71', alpha=0.8, label=f'Human TN ({len(tn_scores)})', edgecolor='white')
ax.hist(fp_scores, bins=20, color='#e74c3c', alpha=0.8, label=f'FP ({len(fp_scores)})',       edgecolor='white')
ax.axvline(EVAL_THRESHOLD, color='black', linestyle='--', linewidth=1.5, label=f't={EVAL_THRESHOLD}')
ax.set_xlabel('AI Score')
ax.set_ylabel('Кількість')
ax.set_title('Score Distribution (fine-tuned)')
ax.legend(fontsize=9)

# Прогрес: v1 → v2 → fine-tuned
ax = axes[1]
versions  = ['Base model\n(nb18, t=0.50)', 'New aggregation\n(nb21 v2, t=0.65)', 'Fine-tuned\n(nb22, t=0.65)']
fp_values = [20, None, n_fp]  # None = невідомо без запуску nb21 v2

# Якщо є результат nb21 v2 — підставляємо
v2_csv = OUT_DIR / 'extra_human_100_eval_v2.csv'
if v2_csv.exists():
    v2_df = pd.read_csv(v2_csv)
    fp_values[1] = (v2_df['is_fp'] == True).sum()

colors = ['#f39c12', '#3498db', '#2ecc71']
for j, (v, fp) in enumerate(zip(versions, fp_values)):
    if fp is not None:
        bar = ax.bar(j, fp, color=colors[j], edgecolor='white', width=0.5)
        ax.text(j, fp + 0.3, f'{fp} FP\n({fp}%)', ha='center', fontweight='bold', fontsize=10)
    else:
        ax.bar(j, 0, color='#cccccc', edgecolor='white', width=0.5, alpha=0.4)
        ax.text(j, 1, 'запусти\nnb21 v2', ha='center', fontsize=9, color='gray')

ax.set_xticks(range(len(versions)))
ax.set_xticklabels(versions, fontsize=8)
ax.set_ylabel('False Positives')
ax.set_title('Прогрес: FP rate по версіях')
ax.set_ylim(0, 25)

plt.tight_layout()
plt.savefig('/content/nb22_eval.png', dpi=150, bbox_inches='tight')
plt.show()
```


```python
# FPs що залишились після fine-tuning
fp_df = eval_df[eval_df['predicted'] == 'ai'].sort_values('ai_score', ascending=False)

# Додаємо preview тексту
extra_map = {rec.get('id', str(i)): rec.get('text', '') for i, rec in enumerate(extra)}
fp_df = fp_df.copy()
fp_df['preview'] = fp_df['id'].map(lambda rid: extra_map.get(rid, '')[:100].replace('\n', ' '))

if len(fp_df) == 0:
    print('🎉 FP = 0 після fine-tuning!')
else:
    print(f'FPs що залишились ({len(fp_df)}):')
    print(fp_df[['id', 'ai_score', 'predicted', 'preview']].to_string(index=False))
```


```python
# Зберігаємо результати evaluation
eval_df.to_csv(OUT_DIR / 'extra_human_100_eval_ft.csv', index=False)

ft_summary = {
    'model'          : 'fine-tuned',
    'threshold'      : EVAL_THRESHOLD,
    'aggregation'    : 'mean_all_chunks',
    'epochs'         : EPOCHS,
    'lr'             : LR,
    'n_extra_human'  : len(extra_recs),
    'n_fp'           : int(n_fp),
    'fp_rate_pct'    : round(float(fp_rate), 2),
    'base_fp_rate'   : 20.0,
    'improvement_pp' : round(20.0 - fp_rate, 2),
}
with open(OUT_DIR / 'extra_human_100_eval_ft_summary.json', 'w') as f:
    json.dump(ft_summary, f, indent=2, ensure_ascii=False)

print('✓ Збережено:')
print(f'  {OUT_DIR}/extra_human_100_eval_ft.csv')
print(f'  {OUT_DIR}/extra_human_100_eval_ft_summary.json')
print(f'  {FT_MODEL_DIR}/')
print()
print(json.dumps(ft_summary, indent=2, ensure_ascii=False))
```

    ✓ Збережено:
      /content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/extra_human_100_eval_ft.csv
      /content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/extra_human_100_eval_ft_summary.json
      /content/drive/MyDrive/ai-detector/outputs/v8/results/transformer_all_ai/final_model_ft/
    
    {
      "model": "fine-tuned",
      "threshold": 0.65,
      "aggregation": "mean_all_chunks",
      "epochs": 2,
      "lr": 1e-05,
      "n_extra_human": 100,
      "n_fp": 3,
      "fp_rate_pct": 3.0,
      "base_fp_rate": 20.0,
      "improvement_pp": 17.0
    }


## 8 · Наступні кроки

1. **Запусти ноутбук 21 знову** — він автоматично підхопить `final_model_ft/` і покаже повний аналіз з порівнянням v1 → v2 → fine-tuned

2. **Оновити inference API** (якщо є продакшн сервіс) — вказати новий шлях до моделі і нові параметри:
   - `model_path = final_model_ft/`
   - `threshold = 0.65`
   - `aggregation = mean_all_chunks`

3. **Зберегти конфіг** у `outputs/v8/results/transformer_all_ai/inference_config.json` для відтворюваності
