# 21 · XLM-RoBERTa — Порівняння human_extra_100 v1 vs v2

## 0 · Підготовка


```python
print('Локальний режим: дані та модель читаються з modules/ml/.')
```

    Локальний режим: дані та модель читаються з modules/ml/.



```python
# Dependencies are expected to be installed in the active local environment.
# If this cell fails later on imports, install modules/ml/requirements.txt in your venv.
print('Використовуємо поточне локальне Python-середовище.')
```

    Використовуємо поточне локальне Python-середовище.



```python
import json, re, unicodedata
from pathlib import Path

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification

# Paths
def find_repo_root(start: Path) -> Path:
    start = start.resolve()
    for candidate in [start, *start.parents]:
        if (candidate / 'modules/ml/data').exists() and (candidate / 'modules/ml/outputs').exists():
            return candidate
    raise FileNotFoundError('Не вдалося знайти repo root.')

REPO_ROOT      = find_repo_root(Path.cwd())
ML_ROOT        = REPO_ROOT / 'modules/ml'
FT_MODEL_DIR   = ML_ROOT / 'outputs/v8/results/transformer_all_ai/final_model_ft'
BASE_MODEL_DIR = ML_ROOT / 'outputs/v8/results/transformer_all_ai/final_model'
MODEL_DIR      = FT_MODEL_DIR if FT_MODEL_DIR.exists() else BASE_MODEL_DIR
EXTRA_FILE_V1  = ML_ROOT / 'data/datasets/human_extra_100.jsonl'
EXTRA_FILE_V2  = ML_ROOT / 'data/datasets/human_extra_100_v2.jsonl'
OUT_DIR        = ML_ROOT / 'outputs/v8/results/transformer_all_ai'
PLOT_DIR       = OUT_DIR / 'extra_human_eval_plots'

REQUIRED_MODEL_FILES = {'config.json'}
MODEL_WEIGHT_FILES   = {'model.safetensors', 'pytorch_model.bin'}
TOKENIZER_FILES      = {'tokenizer.json', 'sentencepiece.bpe.model'}

# Config
MAX_LEN    = 512
STRIDE     = 256
THRESHOLD  = 0.65
DEVICE     = 'cuda' if torch.cuda.is_available() else 'cpu'
BATCH_SIZE = 8 if DEVICE == 'cuda' else 2

COLORS = {'human': '#2ecc71', 'ai': '#e74c3c', 'v1': '#3498db', 'v2': '#9b59b6'}
sns.set_theme(style='whitegrid', font_scale=1.05)
PLOT_DIR.mkdir(parents=True, exist_ok=True)

model_label = 'fine-tuned (nb22)' if FT_MODEL_DIR.exists() else 'base (nb18)'
print(f'Repo root  : {REPO_ROOT}')
print(f'Device     : {DEVICE}')
print(f'Model      : {model_label}  ({MODEL_DIR})')
print(f'Dataset v1 : {EXTRA_FILE_V1}  exists={EXTRA_FILE_V1.exists()}')
print(f'Dataset v2 : {EXTRA_FILE_V2}  exists={EXTRA_FILE_V2.exists()}')
print(f'Threshold  : {THRESHOLD}')
```

    Repo root  : /Users/maksymtkach/Documents/Projects/ai-detection
    Device     : cpu
    Model      : fine-tuned (nb22)  (/Users/maksymtkach/Documents/Projects/ai-detection/modules/ml/outputs/v8/results/transformer_all_ai/final_model_ft)
    Dataset v1 : /Users/maksymtkach/Documents/Projects/ai-detection/modules/ml/data/datasets/human_extra_100.jsonl  exists=True
    Dataset v2 : /Users/maksymtkach/Documents/Projects/ai-detection/modules/ml/data/datasets/human_extra_100_v2.jsonl  exists=True
    Threshold  : 0.65


## 1 · Завантаження моделі та даних


```python
def validate_local_model_dir(path: Path) -> None:
    if not path.exists():
        raise FileNotFoundError(
            f'Model directory does not exist: {path}\n'
            'Очікується final_model_ft після notebook 22 або final_model після notebook 18.'
        )
    if not path.is_dir():
        raise NotADirectoryError(f'Model path is not a directory: {path}')

    existing = {p.name for p in path.iterdir() if p.is_file()}
    missing_required = sorted(REQUIRED_MODEL_FILES - existing)
    has_weights = bool(MODEL_WEIGHT_FILES & existing)
    has_tokenizer = bool(TOKENIZER_FILES & existing)
    if missing_required or not has_weights or not has_tokenizer:
        raise FileNotFoundError(
            f'Incomplete model directory: {path}\n'
            f'Existing files: {sorted(existing)}\n'
            f'Missing required files: {missing_required or "none"}\n'
            f'Has model weights: {has_weights}\n'
            f'Has tokenizer files: {has_tokenizer}'
        )


validate_local_model_dir(MODEL_DIR)
tokenizer = AutoTokenizer.from_pretrained(str(MODEL_DIR), local_files_only=True)
model = AutoModelForSequenceClassification.from_pretrained(str(MODEL_DIR), local_files_only=True)
model.eval().to(DEVICE)
print(f'Модель   : {model.config.model_type}')
print(f'Мітки    : {model.config.id2label}')
print(f'Параметри: {sum(p.numel() for p in model.parameters()):,}')
```


    Loading weights:   0%|          | 0/201 [00:00<?, ?it/s]


    Модель   : xlm-roberta
    Мітки    : {0: 'human', 1: 'ai'}
    Параметри: 278,045,186



```python
def load_jsonl(path: Path) -> list[dict]:
    records = []
    with open(path, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if line:
                records.append(json.loads(line))
    return records

records_v1 = load_jsonl(EXTRA_FILE_V1)
records_v2 = load_jsonl(EXTRA_FILE_V2)

for tag, recs in [('v1', records_v1), ('v2', records_v2)]:
    lengths = [len(r.get('text', '').split()) for r in recs]
    print(f'{tag}: {len(recs)} записів | слів/текст: min={min(lengths)}, max={max(lengths)}, median={int(np.median(lengths))}, mean={np.mean(lengths):.0f}')

ids_v1 = {r['id'] for r in records_v1}
ids_v2 = {r['id'] for r in records_v2}
common = ids_v1 & ids_v2
print(f'Спільних ID: {len(common)}')
```

    v1: 100 записів | слів/текст: min=51, max=4668, median=876, mean=1291
    v2: 100 записів | слів/текст: min=53, max=4911, median=922, mean=1228
    Спільних ID: 0


## 2 · Інференс


```python
def robust_normalize(text: str) -> str:
    text = unicodedata.normalize('NFKC', text)
    text = re.sub(r'\s+', ' ', text)
    return text.strip()


def make_chunks(text: str):
    enc = tokenizer(text, add_special_tokens=False, return_attention_mask=False)
    ids = enc['input_ids']
    effective = MAX_LEN - 2
    chunks = []
    for start in range(0, max(len(ids), 1), STRIDE):
        chunk = ids[start: start + effective]
        full  = [tokenizer.cls_token_id] + chunk + [tokenizer.sep_token_id]
        pad   = MAX_LEN - len(full)
        chunks.append({
            'input_ids':      full + [tokenizer.pad_token_id] * pad,
            'attention_mask': [1] * len(full) + [0] * pad,
        })
        if start + effective >= len(ids):
            break
    return chunks, len(ids)


def predict_full(text: str) -> dict:
    text = robust_normalize(text)
    chunks, total_tokens = make_chunks(text)
    if not chunks:
        return {'ai_score': 0.0, 'chunk_scores': [], 'n_chunks': 0, 'n_tokens': 0}

    chunk_ai_probs = []
    for i in range(0, len(chunks), BATCH_SIZE):
        batch  = chunks[i: i + BATCH_SIZE]
        ids_t  = torch.tensor([c['input_ids']     for c in batch], dtype=torch.long).to(DEVICE)
        mask_t = torch.tensor([c['attention_mask'] for c in batch], dtype=torch.long).to(DEVICE)
        with torch.no_grad():
            logits = model(input_ids=ids_t, attention_mask=mask_t).logits
        probs = torch.softmax(logits, dim=-1).cpu().numpy()
        chunk_ai_probs.extend(probs[:, 1].tolist())

    ai_arr = np.array(chunk_ai_probs)
    return {
        'ai_score':     float(ai_arr.mean()),
        'chunk_max':    float(ai_arr.max()),
        'ai_ratio':     float((ai_arr > 0.5).mean()),
        'chunk_scores': chunk_ai_probs,
        'n_chunks':     len(chunks),
        'n_tokens':     total_tokens,
    }


def run_inference(records: list[dict]) -> tuple[pd.DataFrame, dict]:
    rows = []
    chunk_scores_map = {}
    for i, rec in enumerate(records):
        text = rec.get('text', '').strip()
        rid  = rec.get('id', str(i))
        if not text:
            continue
        pred  = predict_full(text)
        label = 'ai' if pred['ai_score'] >= THRESHOLD else 'human'
        rows.append({
            'idx':        i,
            'id':         rid,
            'ai_score':   pred['ai_score'],
            'chunk_max':  pred['chunk_max'],
            'ai_ratio':   pred['ai_ratio'],
            'n_chunks':   pred['n_chunks'],
            'n_tokens':   pred['n_tokens'],
            'word_count': len(text.split()),
            'predicted':  label,
            'is_fp':      label == 'ai',
            'preview':    text[:120].replace('\n', ' '),
        })
        chunk_scores_map[rid] = pred['chunk_scores']
        if (i + 1) % 20 == 0:
            print(f'  [{i+1:3d}/{len(records)}]')
    return pd.DataFrame(rows), chunk_scores_map

print('Inference functions defined.')
```

    Inference functions defined.



```python
print('Running inference on v1...')
df_v1, chunks_v1 = run_inference(records_v1)
print(f'v1 done: {len(df_v1)} texts\n')

print('Running inference on v2...')
df_v2, chunks_v2 = run_inference(records_v2)
print(f'v2 done: {len(df_v2)} texts')
```

    Running inference on v1...


    Token indices sequence length is longer than the specified maximum sequence length for this model (667 > 512). Running this sequence through the model will result in indexing errors


      [ 20/100]
      [ 40/100]
      [ 60/100]
      [ 80/100]
      [100/100]
    v1 done: 100 texts
    
    Running inference on v2...
      [ 20/100]
      [ 40/100]
      [ 60/100]
      [ 80/100]
      [100/100]
    v2 done: 100 texts


## 3 · Результати


```python
def dataset_stats(df: pd.DataFrame) -> dict:
    n      = len(df)
    n_fp   = df['is_fp'].sum()
    return {
        'n_total':    n,
        'n_human':    n - n_fp,
        'n_fp':       n_fp,
        'fp_rate':    n_fp / n * 100,
        'avg_score':  df['ai_score'].mean(),
        'med_score':  df['ai_score'].median(),
        'max_score':  df['ai_score'].max(),
    }

s1 = dataset_stats(df_v1)
s2 = dataset_stats(df_v2)

header = f"{'Metric':<25} {'v1':>10} {'v2':>10}"
sep    = '-' * len(header)
print(header)
print(sep)
for key, label in [
    ('n_total',   'Total texts'),
    ('n_human',   'Correct (human)'),
    ('n_fp',      'False positives'),
    ('fp_rate',   'FP rate (%)'),
    ('avg_score', 'Avg AI score'),
    ('med_score', 'Median AI score'),
    ('max_score', 'Max AI score'),
]:
    v1_val = s1[key]
    v2_val = s2[key]
    fmt = '.1f' if isinstance(v1_val, float) else 'd'
    print(f'{label:<25} {v1_val:>10{fmt}} {v2_val:>10{fmt}}')
```

    Metric                            v1         v2
    -----------------------------------------------
    Total texts                      100        100
    Correct (human)                   97         97
    False positives                    3          3
    FP rate (%)                      3.0        3.0
    Avg AI score                     0.1        0.0
    Median AI score                  0.0        0.0
    Max AI score                     1.0        1.0


## 4 · Порівняння датасетів


```python
# Texts that appear in both datasets
common_ids = set(df_v1['id']) & set(df_v2['id'])
print(f'Common IDs across both datasets: {len(common_ids)}')

if common_ids:
    merged = df_v1[df_v1['id'].isin(common_ids)][['id', 'ai_score', 'is_fp']].rename(
        columns={'ai_score': 'score_v1', 'is_fp': 'fp_v1'}
    ).merge(
        df_v2[df_v2['id'].isin(common_ids)][['id', 'ai_score', 'is_fp']].rename(
            columns={'ai_score': 'score_v2', 'is_fp': 'fp_v2'}
        ),
        on='id'
    )
    merged['delta'] = merged['score_v2'] - merged['score_v1']
    merged['status'] = merged.apply(
        lambda r: 'same'
                  if r['fp_v1'] == r['fp_v2']
                  else ('fp_only_v1' if r['fp_v1'] else 'fp_only_v2'),
        axis=1
    )
    print(merged['status'].value_counts().to_string())
    print(f'\nScore delta (v2 - v1): mean={merged["delta"].mean():.4f}, std={merged["delta"].std():.4f}')
else:
    print('No common IDs — datasets are fully disjoint.')
    print('Comparing distributions only (see section 5).')
```

    Common IDs across both datasets: 0
    No common IDs — datasets are fully disjoint.
    Comparing distributions only (see section 5).



```python
fig, axes = plt.subplots(1, 2, figsize=(11, 4))
fig.suptitle('v1 vs v2 dataset comparison', fontsize=12)

# FP count bar
ax = axes[0]
bars = ax.bar(['v1', 'v2'], [s1['n_fp'], s2['n_fp']],
              color=[COLORS['v1'], COLORS['v2']], width=0.4)
for bar, val in zip(bars, [s1['n_fp'], s2['n_fp']]):
    ax.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 0.05,
            str(val), ha='center', fontweight='bold')
ax.set_ylabel('False positives')
ax.set_title(f'FP count (threshold={THRESHOLD})')
ax.set_ylim(0, max(s1['n_fp'], s2['n_fp']) + 2)

# Score distribution overlay
ax = axes[1]
ax.hist(df_v1['ai_score'], bins=30, color=COLORS['v1'], alpha=0.6, label='v1', edgecolor='white')
ax.hist(df_v2['ai_score'], bins=30, color=COLORS['v2'], alpha=0.6, label='v2', edgecolor='white')
ax.axvline(THRESHOLD, color='black', linestyle='--', linewidth=1.2, label=f'threshold={THRESHOLD}')
ax.set_xlabel('AI score')
ax.set_ylabel('Count')
ax.set_title('Score distribution')
ax.legend()

plt.tight_layout()
plt.savefig(PLOT_DIR / 'nb21_dataset_compare.png', dpi=150, bbox_inches='tight')
plt.show()
```


    
![png](21_EXTRA_HUMAN_EVAL_files/21_EXTRA_HUMAN_EVAL_15_0.png)
    


## 5 · Розподіл AI score


```python
fig, axes = plt.subplots(2, 2, figsize=(12, 8))
fig.suptitle(f'AI score distribution (threshold={THRESHOLD})', fontsize=12)

for row_idx, (df, tag, color) in enumerate([(df_v1, 'v1', COLORS['v1']), (df_v2, 'v2', COLORS['v2'])]):
    human_sc = df[~df['is_fp']]['ai_score']
    fp_sc    = df[df['is_fp']]['ai_score']

    # Histogram
    ax = axes[row_idx][0]
    ax.hist(human_sc, bins=25, color=COLORS['human'], alpha=0.8, label=f'Human ({len(human_sc)})', edgecolor='white')
    ax.hist(fp_sc,    bins=25, color=COLORS['ai'],    alpha=0.8, label=f'FP ({len(fp_sc)})',        edgecolor='white')
    ax.axvline(THRESHOLD, color='black', linestyle='--', linewidth=1.2, label=f'threshold={THRESHOLD}')
    ax.set_title(f'{tag} — histogram')
    ax.set_xlabel('AI score')
    ax.set_ylabel('Count')
    ax.legend(fontsize=9)

    # AI ratio vs score scatter
    ax = axes[row_idx][1]
    ax.scatter(df[~df['is_fp']]['ai_ratio'], df[~df['is_fp']]['ai_score'],
               c=COLORS['human'], alpha=0.7, s=50, edgecolors='white', label='Human')
    if fp_sc.any():
        ax.scatter(df[df['is_fp']]['ai_ratio'], df[df['is_fp']]['ai_score'],
                   c=COLORS['ai'], alpha=0.9, s=70, edgecolors='white', marker='D', label='FP')
    ax.axhline(THRESHOLD, color='black', linestyle='--', linewidth=1.2)
    ax.set_title(f'{tag} — AI ratio vs score')
    ax.set_xlabel('Fraction of AI chunks (>0.5)')
    ax.set_ylabel('AI score (mean)')
    ax.legend(fontsize=9)

plt.tight_layout()
plt.savefig(PLOT_DIR / 'nb21_score_dist.png', dpi=150, bbox_inches='tight')
plt.show()
```


    
![png](21_EXTRA_HUMAN_EVAL_files/21_EXTRA_HUMAN_EVAL_17_0.png)
    


## 6 · Confidence buckets


```python
bins    = [0.0, 0.2, 0.4, THRESHOLD, 0.75, 0.9, 1.01]
blabels = [
    f'0.0-0.2 (human)',
    f'0.2-0.4',
    f'0.4-{THRESHOLD} (border)',
    f'{THRESHOLD}-0.75 (AI)',
    f'0.75-0.9',
    f'0.9-1.0 (AI)',
]
bcolors = [COLORS['human'], COLORS['human'], '#a8e6a8', '#f5a8a8', COLORS['ai'], COLORS['ai']]

fig, axes = plt.subplots(1, 2, figsize=(14, 4))
fig.suptitle('Confidence buckets', fontsize=12)

for ax, (df, tag) in zip(axes, [(df_v1, 'v1'), (df_v2, 'v2')]):
    df = df.copy()
    df['bucket'] = pd.cut(df['ai_score'], bins=bins, labels=blabels, right=False)
    counts = df['bucket'].value_counts().reindex(blabels).fillna(0).astype(int)
    bars = ax.bar(range(len(blabels)), counts.values, color=bcolors, edgecolor='white')
    ax.set_xticks(range(len(blabels)))
    ax.set_xticklabels(blabels, fontsize=7, rotation=15, ha='right')
    ax.axvline(2.5, color='black', linestyle='--', linewidth=1.2)
    for bar, val in zip(bars, counts.values):
        if val > 0:
            ax.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 0.1,
                    str(val), ha='center', fontweight='bold', fontsize=9)
    ax.set_ylabel('Count')
    ax.set_title(tag)

plt.tight_layout()
plt.savefig(PLOT_DIR / 'nb21_buckets.png', dpi=150, bbox_inches='tight')
plt.show()

print(f"{'Bucket':<25} {'v1':>6} {'v2':>6}")
print('-' * 40)
df_v1_copy = df_v1.copy()
df_v2_copy = df_v2.copy()
df_v1_copy['bucket'] = pd.cut(df_v1_copy['ai_score'], bins=bins, labels=blabels, right=False)
df_v2_copy['bucket'] = pd.cut(df_v2_copy['ai_score'], bins=bins, labels=blabels, right=False)
c1 = df_v1_copy['bucket'].value_counts().reindex(blabels).fillna(0).astype(int)
c2 = df_v2_copy['bucket'].value_counts().reindex(blabels).fillna(0).astype(int)
for lbl in blabels:
    print(f'{lbl:<25} {c1[lbl]:>6} {c2[lbl]:>6}')
```


    
![png](21_EXTRA_HUMAN_EVAL_files/21_EXTRA_HUMAN_EVAL_19_0.png)
    


    Bucket                        v1     v2
    ----------------------------------------
    0.0-0.2 (human)               93     95
    0.2-0.4                        3      2
    0.4-0.65 (border)              1      0
    0.65-0.75 (AI)                 0      0
    0.75-0.9                       0      0
    0.9-1.0 (AI)                   3      3


## 7 · FP аналіз


```python
def print_fps(df: pd.DataFrame, chunks_map: dict, tag: str) -> None:
    fp_df = df[df['is_fp']].sort_values('ai_score', ascending=False).reset_index(drop=True)
    print(f'--- {tag}: {len(fp_df)} FP ---')
    if len(fp_df) == 0:
        print('  No false positives.')
        return
    for rank, row in fp_df.iterrows():
        chunks = chunks_map.get(row['id'], [])
        chunk_str = '  '.join(f'[c{j}:{s:.2f}]' for j, s in enumerate(chunks))
        print(f'#{rank+1:02d}  score={row["ai_score"]:.4f}  ai_ratio={row["ai_ratio"]:.2f}  words={row["word_count"]}  chunks={row["n_chunks"]}')
        print(f'     id={row["id"][:70]}')
        print(f'     chunk scores: {chunk_str}')
        print(f'     text: {row["preview"]}...')
        print()

print_fps(df_v1, chunks_v1, 'v1')
print_fps(df_v2, chunks_v2, 'v2')
```

    --- v1: 3 FP ---
    #01  score=0.9998  ai_ratio=1.00  words=342  chunks=2
         id=tvory_7135
         chunk scores: [c0:1.00]  [c1:1.00]
         text: Павло Архипович Загребельний — наш сучасник. Видатний український письменник, автор двадцяти дев'яти романів, ніколи не ...
    
    #02  score=0.9994  ai_ratio=1.00  words=126  chunks=1
         id=zn_ukr_SCIENCE_nasha_galaktika_nalichue_500_milyoniv_pridatnih_dlya_zh
         chunk scores: [c0:1.00]
         text: Заява астрономів заснована на даних, які вони отримали за допомогою космічного телескопаKepler. Висновки побудовані за м...
    
    #03  score=0.9935  ai_ratio=1.00  words=212  chunks=1
         id=tvory_zl_7069
         chunk scores: [c0:0.99]
         text: Ще з давніх часів людство хвилює одне запитання: як зробити світ гармонійним, як досягти того, щоб усім жилося добре? Ві...
    
    --- v2: 3 FP ---
    #01  score=1.0000  ai_ratio=1.00  words=53  chunks=1
         id=answers_10931
         chunk scores: [c0:1.00]
         text: Донеччина — це край, де пройшли незабутнє дитинство і юність поета. Володимира Сосюру справедливо називають співцем доне...
    
    #02  score=0.9998  ai_ratio=1.00  words=111  chunks=1
         id=health_ua_70026
         chunk scores: [c0:1.00]
         text: Уже понад сто днів українці живуть в умовах стресу, спричиненого повномасштабним вторгненням військ Російської Федерації...
    
    #03  score=0.9985  ai_ratio=1.00  words=200  chunks=1
         id=tvory_10104
         chunk scores: [c0:1.00]
         text: Материнська любов — це, мабуть, найсильніше та щонайсвятіше почуття. Заради своєї дитини матері ладні піти на будь-які ж...
    


## 8 · Висновки


```python
print(f'Model: {model_label}  |  threshold={THRESHOLD}  |  aggregation=mean_all_chunks')
print()
print(f'v1 ({EXTRA_FILE_V1.name}): FP={s1["n_fp"]}/{s1["n_total"]}  ({s1["fp_rate"]:.1f}%)')
print(f'v2 ({EXTRA_FILE_V2.name}): FP={s2["n_fp"]}/{s2["n_total"]}  ({s2["fp_rate"]:.1f}%)')
print()

diff = s2['fp_rate'] - s1['fp_rate']
if abs(diff) < 2:
    verdict = 'Datasets behave similarly.'
elif diff > 0:
    verdict = f'v2 has a higher FP rate (+{diff:.1f} pp). Model generalizes worse on v2 texts.'
else:
    verdict = f'v2 has a lower FP rate ({diff:.1f} pp). Model generalizes better on v2 texts.'
print(verdict)
print()
print('Next step: notebook 22 (fine-tuning on FP texts from both datasets)')
```

    Model: fine-tuned (nb22)  |  threshold=0.65  |  aggregation=mean_all_chunks
    
    v1 (human_extra_100.jsonl): FP=3/100  (3.0%)
    v2 (human_extra_100_v2.jsonl): FP=3/100  (3.0%)
    
    Datasets behave similarly.
    
    Next step: notebook 22 (fine-tuning on FP texts from both datasets)



```python
OUT_DIR.mkdir(parents=True, exist_ok=True)

save_cols = ['idx', 'id', 'ai_score', 'chunk_max', 'ai_ratio',
             'n_chunks', 'n_tokens', 'word_count', 'predicted', 'is_fp', 'preview']
df_v1[save_cols].to_csv(OUT_DIR / 'extra_human_100_eval_v1.csv', index=False)
df_v2[save_cols].to_csv(OUT_DIR / 'extra_human_100_eval_v2.csv', index=False)

summary = {
    'model':       model_label,
    'threshold':   THRESHOLD,
    'aggregation': 'mean_all_chunks',
    'v1': {
        'file':          EXTRA_FILE_V1.name,
        'n_total':        s1['n_total'],
        'n_fp':           s1['n_fp'],
        'fp_rate_pct':    round(s1['fp_rate'], 2),
        'avg_ai_score':   round(s1['avg_score'], 4),
    },
    'v2': {
        'file':          EXTRA_FILE_V2.name,
        'n_total':        s2['n_total'],
        'n_fp':           s2['n_fp'],
        'fp_rate_pct':    round(s2['fp_rate'], 2),
        'avg_ai_score':   round(s2['avg_score'], 4),
    },
}
with open(OUT_DIR / 'extra_human_100_eval_summary.json', 'w') as f:
    json.dump(summary, f, indent=2, ensure_ascii=False)

print('Saved:')
print(f'  {OUT_DIR}/extra_human_100_eval_v1.csv')
print(f'  {OUT_DIR}/extra_human_100_eval_v2.csv')
print(f'  {OUT_DIR}/extra_human_100_eval_summary.json')
print()
print(json.dumps(summary, indent=2, ensure_ascii=False))
```


    ---------------------------------------------------------------------------

    TypeError                                 Traceback (most recent call last)

    Cell In[15], line 28
         24         'avg_ai_score':   round(s2['avg_score'], 4),
         25     },
         26 }
         27 with open(OUT_DIR / 'extra_human_100_eval_summary.json', 'w') as f:
    ---> 28     json.dump(summary, f, indent=2, ensure_ascii=False)
         29 
         30 print('Saved:')
         31 print(f'  {OUT_DIR}/extra_human_100_eval_v1.csv')


    File /Library/Frameworks/Python.framework/Versions/3.13/lib/python3.13/json/__init__.py:179, in dump(obj, fp, skipkeys, ensure_ascii, check_circular, allow_nan, cls, indent, separators, default, sort_keys, **kw)
        173     iterable = cls(skipkeys=skipkeys, ensure_ascii=ensure_ascii,
        174         check_circular=check_circular, allow_nan=allow_nan, indent=indent,
        175         separators=separators,
        176         default=default, sort_keys=sort_keys, **kw).iterencode(obj)
        177 # could accelerate with writelines in some versions of Python, at
        178 # a debuggability cost
    --> 179 for chunk in iterable:
        180     fp.write(chunk)


    File /Library/Frameworks/Python.framework/Versions/3.13/lib/python3.13/json/encoder.py:433, in _make_iterencode.<locals>._iterencode(o, _current_indent_level)
        431     yield from _iterencode_list(o, _current_indent_level)
        432 elif isinstance(o, dict):
    --> 433     yield from _iterencode_dict(o, _current_indent_level)
        434 else:
        435     if markers is not None:


    File /Library/Frameworks/Python.framework/Versions/3.13/lib/python3.13/json/encoder.py:407, in _make_iterencode.<locals>._iterencode_dict(dct, _current_indent_level)
        405         else:
        406             chunks = _iterencode(value, _current_indent_level)
    --> 407         yield from chunks
        408 if not first and newline_indent is not None:
        409     _current_indent_level -= 1


    File /Library/Frameworks/Python.framework/Versions/3.13/lib/python3.13/json/encoder.py:407, in _make_iterencode.<locals>._iterencode_dict(dct, _current_indent_level)
        405         else:
        406             chunks = _iterencode(value, _current_indent_level)
    --> 407         yield from chunks
        408 if not first and newline_indent is not None:
        409     _current_indent_level -= 1


    File /Library/Frameworks/Python.framework/Versions/3.13/lib/python3.13/json/encoder.py:440, in _make_iterencode.<locals>._iterencode(o, _current_indent_level)
        438         raise ValueError("Circular reference detected")
        439     markers[markerid] = o
    --> 440 o = _default(o)
        441 yield from _iterencode(o, _current_indent_level)
        442 if markers is not None:


    File /Library/Frameworks/Python.framework/Versions/3.13/lib/python3.13/json/encoder.py:180, in JSONEncoder.default(self, o)
        161 def default(self, o):
        162     """Implement this method in a subclass such that it returns
        163     a serializable object for ``o``, or calls the base implementation
        164     (to raise a ``TypeError``).
       (...)    178 
        179     """
    --> 180     raise TypeError(f'Object of type {o.__class__.__name__} '
        181                     f'is not JSON serializable')


    TypeError: Object of type int64 is not JSON serializable

