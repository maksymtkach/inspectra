"""
make_presentation.py
Generates Inspectra_bachelor_presentation.pptx
"""

from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt
import pptx.oxml.ns as ns
from lxml import etree
import copy

OUT = "/Users/maksymtkach/Documents/Projects/ai-detection/research/paper/Inspectra_bachelor_presentation.pptx"

# ── Brand palette ────────────────────────────────────────────────────────────
TEAL      = RGBColor(0x0d, 0x9d, 0x8f)   # teal-600 from Tailwind (brand accent)
TEAL_DARK = RGBColor(0x0f, 0x76, 0x6e)   # teal-700
TEAL_PALE = RGBColor(0xcc, 0xfb, 0xf1)   # teal-100
SLATE     = RGBColor(0x1e, 0x29, 0x3b)   # slate-900 (main dark)
SLATE_MID = RGBColor(0x47, 0x55, 0x69)   # slate-600
SLATE_L   = RGBColor(0xf1, 0xf5, 0xf9)   # slate-100 (background)
WHITE     = RGBColor(0xff, 0xff, 0xff)
RED_PALE  = RGBColor(0xfe, 0xe2, 0xe2)
RED_MID   = RGBColor(0xdc, 0x26, 0x26)
AMBER     = RGBColor(0xd9, 0x77, 0x06)
AMBER_PAL = RGBColor(0xfe, 0xf3, 0xc7)
GREEN     = RGBColor(0x16, 0xa3, 0x4a)
GREEN_PAL = RGBColor(0xdc, 0xfc, 0xe7)

W = Inches(13.33)   # widescreen 16:9
H = Inches(7.5)

prs = Presentation()
prs.slide_width  = W
prs.slide_height = H

BLANK = prs.slide_layouts[6]   # truly blank

# ── Low-level helpers ─────────────────────────────────────────────────────────

def add_rect(slide, left, top, width, height, fill_color=None, line_color=None, line_width=Pt(0)):
    shape = slide.shapes.add_shape(1, left, top, width, height)  # MSO_SHAPE_TYPE.RECTANGLE = 1
    shape.line.width = line_width
    if fill_color:
        shape.fill.solid()
        shape.fill.fore_color.rgb = fill_color
    else:
        shape.fill.background()
    if line_color:
        shape.line.color.rgb = line_color
    else:
        shape.line.fill.background()
    return shape

def add_textbox(slide, text, left, top, width, height,
                font_size=Pt(14), bold=False, color=SLATE, align=PP_ALIGN.LEFT,
                wrap=True, italic=False):
    txb = slide.shapes.add_textbox(left, top, width, height)
    tf  = txb.text_frame
    tf.word_wrap = wrap
    p   = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.size  = font_size
    run.font.bold  = bold
    run.font.color.rgb = color
    run.font.italic = italic
    return txb

def add_label_box(slide, label, left, top, width, height,
                  bg=TEAL_PALE, txt_color=TEAL_DARK, font_size=Pt(12), bold=False):
    add_rect(slide, left, top, width, height, fill_color=bg)
    add_textbox(slide, label, left, top, width, height,
                font_size=font_size, bold=bold, color=txt_color,
                align=PP_ALIGN.CENTER)

def slide_bg(slide, color=WHITE):
    rect = add_rect(slide, 0, 0, W, H, fill_color=color)
    slide.shapes._spTree.remove(rect._element)
    slide.shapes._spTree.insert(2, rect._element)

def accent_bar(slide, height=Inches(0.06), color=TEAL):
    add_rect(slide, 0, 0, W, height, fill_color=color)

def bottom_bar(slide, height=Inches(0.06), color=TEAL):
    add_rect(slide, 0, H - height, W, height, fill_color=color)

def section_tag(slide, text, left=Inches(0.6), top=Inches(0.25)):
    add_label_box(slide, text, left, top, Inches(2.2), Inches(0.32),
                  bg=TEAL_PALE, txt_color=TEAL_DARK, font_size=Pt(11), bold=True)

def slide_title(slide, text, top=Inches(0.72), color=SLATE):
    add_textbox(slide, text, Inches(0.6), top, Inches(12.1), Inches(0.7),
                font_size=Pt(30), bold=True, color=color)

def divider(slide, top, color=SLATE_L):
    add_rect(slide, Inches(0.6), top, Inches(12.1), Inches(0.02), fill_color=color)

def bullet_list(slide, items, left, top, width, height,
                font_size=Pt(14), color=SLATE, spacing=Inches(0.38)):
    y = top
    for item in items:
        add_textbox(slide, f"• {item}", left, y, width, Inches(0.35),
                    font_size=font_size, color=color)
        y += spacing
    return y

def tech_pill(slide, label, left, top, w=Inches(1.8), h=Inches(0.38)):
    add_rect(slide, left, top, w, h, fill_color=SLATE_L)
    add_textbox(slide, label, left, top, w, h,
                font_size=Pt(12), color=SLATE, align=PP_ALIGN.CENTER)

def flow_box(slide, text, left, top, w=Inches(2.8), h=Inches(0.52),
             bg=TEAL_PALE, tc=TEAL_DARK, fs=Pt(12.5), bold=False):
    add_rect(slide, left, top, w, h, fill_color=bg)
    add_textbox(slide, text, left, top, w, h,
                font_size=fs, color=tc, align=PP_ALIGN.CENTER, bold=bold)

def arrow(slide, left, top, vertical=True):
    """Draw a simple ▼ or ► text arrow."""
    ch = "▼" if vertical else "►"
    add_textbox(slide, ch, left, top, Inches(0.4), Inches(0.3),
                font_size=Pt(14), color=TEAL, align=PP_ALIGN.CENTER)

def card(slide, title, bullets, left, top, w, h, bg=SLATE_L, title_color=TEAL_DARK, fs=Pt(12)):
    add_rect(slide, left, top, w, h, fill_color=bg)
    add_textbox(slide, title, left + Inches(0.12), top + Inches(0.1), w - Inches(0.24), Inches(0.35),
                font_size=Pt(13), bold=True, color=title_color)
    y = top + Inches(0.48)
    for b in bullets:
        add_textbox(slide, f"• {b}", left + Inches(0.14), y,
                    w - Inches(0.28), Inches(0.3), font_size=fs, color=SLATE)
        y += Inches(0.31)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 1 — Title
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, SLATE)

# top teal stripe
add_rect(sl, 0, 0, W, Inches(0.08), fill_color=TEAL)

# big teal left panel
add_rect(sl, 0, Inches(0.08), Inches(5.0), H - Inches(0.08), fill_color=TEAL_DARK)

# INSPECTRA logotype
add_textbox(sl, "INSPECTRA", Inches(0.25), Inches(1.5), Inches(4.5), Inches(1.0),
            font_size=Pt(46), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
add_textbox(sl, "Academic Integrity Platform", Inches(0.25), Inches(2.5), Inches(4.5), Inches(0.4),
            font_size=Pt(13), color=TEAL_PALE, align=PP_ALIGN.CENTER, italic=True)

# decorative teal circle
from pptx.util import Inches as I
shape = sl.shapes.add_shape(9, I(0.6), I(4.2), I(3.8), I(3.8))  # 9 = oval
shape.fill.solid(); shape.fill.fore_color.rgb = TEAL
shape.line.fill.background()
shape.fill.fore_color.theme_color  # just access to avoid error

# overwrite with proper oval
sl.shapes._spTree.remove(shape._element)
# Use add_shape with MSO_SHAPE_TYPE oval=9
oval = sl.shapes.add_shape(9, I(1.1), I(4.5), I(2.8), I(2.8))
oval.fill.solid(); oval.fill.fore_color.rgb = TEAL
oval.line.fill.background()
add_textbox(sl, "AI\nDetection", I(1.1), I(5.2), I(2.8), I(0.8),
            font_size=Pt(22), bold=True, color=WHITE, align=PP_ALIGN.CENTER)

# Right panel — title block
add_textbox(sl,
    "Розробка вебплатформи для підтримки\nакадемічної доброчесності\nз використанням AI-детекції тексту",
    I(5.3), I(1.2), I(7.6), I(1.8),
    font_size=Pt(24), bold=True, color=WHITE)

add_rect(sl, I(5.3), I(3.2), I(5.5), I(0.03), fill_color=TEAL)

meta = [
    ("Виконав:", "[ПІБ автора]"),
    ("Керівник:", "[ПІБ наукового керівника]"),
    ("Кафедра:", "[Назва кафедри]"),
    ("Університет:", "[Назва університету]"),
    ("Рік:", "2025"),
]
y = I(3.35)
for label, val in meta:
    add_textbox(sl, label, I(5.3), y, I(1.8), I(0.32), font_size=Pt(12), color=TEAL_PALE, bold=True)
    add_textbox(sl, val,   I(7.1), y, I(5.5), I(0.32), font_size=Pt(12), color=WHITE)
    y += I(0.37)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 2 — Актуальність
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "АКТУАЛЬНІСТЬ")
slide_title(sl, "Проблема: AI у навчанні та перевірці знань")
divider(sl, I(1.48))

# 4 problem cards in a row
problems = [
    ("ChatGPT, Gemini\nдоступні всім",     "AI-інструменти стали\nзвичним явищем серед\nстудентів"),
    ("Викладач бачить\nлише текст",         "Класичний підхід\nне дає змоги перевірити\nпроцес написання"),
    ("Детектори аналізують\nлише результат","Фінальний текст без\ncontext — недостатньо\nдля висновку"),
    ("Відсутність\nпрозорості",             "Немає інструменту\nщо допоміг би\nвикладачу обґрунтовано"),
]
colors = [RED_PALE, AMBER_PAL, TEAL_PALE, SLATE_L]
tx_colors = [RED_MID, AMBER, TEAL_DARK, SLATE]
x = I(0.55)
for i, (title, body) in enumerate(problems):
    bg = colors[i]; tc = tx_colors[i]
    add_rect(sl, x, I(1.6), I(2.9), I(3.4), fill_color=bg)
    add_textbox(sl, title, x+I(0.12), I(1.72), I(2.66), I(0.7),
                font_size=Pt(13.5), bold=True, color=tc)
    add_textbox(sl, body,  x+I(0.12), I(2.45), I(2.66), I(2.4),
                font_size=Pt(12), color=SLATE)
    x += I(3.1)

# Key phrase box
add_rect(sl, I(0.55), I(5.2), I(12.2), I(0.9), fill_color=TEAL_PALE)
add_rect(sl, I(0.55), I(5.2), I(0.06), I(0.9), fill_color=TEAL)
add_textbox(sl,
    "«Проблема не у самому використанні AI, а у відсутності прозорості\nщодо авторства та процесу створення відповіді.»",
    I(0.75), I(5.3), I(11.9), I(0.72),
    font_size=Pt(13.5), italic=True, color=TEAL_DARK)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 3 — Існуючі підходи / порівняння
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "АНАЛІЗ ПРЕДМЕТНОЇ ОБЛАСТІ")
slide_title(sl, "Обмеження існуючих підходів")
divider(sl, I(1.48))

# Left column — existing
add_rect(sl, I(0.55), I(1.58), I(5.8), I(4.8), fill_color=RED_PALE)
add_textbox(sl, "Звичайний AI-детектор", I(0.7), I(1.68), I(5.5), I(0.42),
            font_size=Pt(16), bold=True, color=RED_MID)
left_items = [
    "Аналізує тільки фінальний текст",
    "Не бачить процес написання",
    "Може помилятися на коротких текстах",
    "Не враховує контекст навчання",
    "Ізольований від системи тестування",
    "Не дає обґрунтування викладачу",
]
bullet_list(sl, left_items, I(0.78), I(2.2), I(5.4), I(3.5),
            font_size=Pt(13), color=SLATE, spacing=I(0.36))

# VS badge
add_rect(sl, I(6.2), I(3.3), I(0.9), I(0.6), fill_color=SLATE)
add_textbox(sl, "VS", I(6.2), I(3.3), I(0.9), I(0.6),
            font_size=Pt(18), bold=True, color=WHITE, align=PP_ALIGN.CENTER)

# Right column — Inspectra
add_rect(sl, I(7.0), I(1.58), I(5.8), I(4.8), fill_color=TEAL_PALE)
add_textbox(sl, "Inspectra", I(7.15), I(1.68), I(5.5), I(0.42),
            font_size=Pt(16), bold=True, color=TEAL_DARK)
right_items = [
    "Аналізує текст + typing behavior",
    "Показує timeline набору відповіді",
    "Фіксує paste events та паузи",
    "Інтегрована у систему тестування",
    "Chunk-level аналіз (кожен абзац)",
    "Фінальне рішення — за викладачем",
]
bullet_list(sl, right_items, I(7.18), I(2.2), I(5.4), I(3.5),
            font_size=Pt(13), color=SLATE, spacing=I(0.36))

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 4 — Мета, об'єкт, предмет
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "ПОСТАНОВКА ЗАДАЧІ")
slide_title(sl, "Мета, об'єкт і предмет дослідження")
divider(sl, I(1.48))

blocks = [
    ("МЕТА", TEAL, TEAL_PALE,
     "Розробити вебплатформу для підтримки академічної доброчесності,\n"
     "яка забезпечує створення тестів, збір відповідей студентів,\n"
     "AI-аналіз відкритих відповідей і надання викладачу\n"
     "аналітичних сигналів для перевірки."),
    ("ОБ'ЄКТ", SLATE, SLATE_L,
     "Процес контролю академічної доброчесності\nв освітньому середовищі."),
    ("ПРЕДМЕТ", SLATE, SLATE_L,
     "Методи та програмні засоби виявлення AI-згенерованого тексту\nу вебплатформах для тестування."),
]
y = I(1.65)
for label, lc, bg, text in blocks:
    h = I(1.5) if label == "МЕТА" else I(1.1)
    add_rect(sl, I(0.55), y, I(0.06), h, fill_color=lc)
    add_rect(sl, I(0.61), y, I(12.1), h, fill_color=bg)
    add_textbox(sl, label, I(0.75), y + I(0.08), I(1.5), I(0.35),
                font_size=Pt(11), bold=True, color=lc)
    add_textbox(sl, text, I(0.75), y + I(0.35), I(11.7), h - I(0.38),
                font_size=Pt(13.5), color=SLATE)
    y += h + I(0.18)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 5 — Завдання роботи
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "ЗАВДАННЯ РОБОТИ")
slide_title(sl, "Завдання дослідження")
divider(sl, I(1.48))

tasks = [
    ("01", "Проаналізувати проблему AI-згенерованих відповідей у вищій освіті"),
    ("02", "Дослідити підходи до детекції AI-тексту: TF-IDF, трансформери, ансамблі"),
    ("03", "Спроектувати повну архітектуру платформи (frontend, backend, ML-сервіс, БД)"),
    ("04", "Реалізувати модуль тестування з кількома типами питань і автоматичною перевіркою"),
    ("05", "Реалізувати збір і аналіз typing history у відкритих відповідях"),
    ("06", "Інтегрувати ML-сервіс (XLM-RoBERTa + TF-IDF ensemble) для аналізу тексту"),
    ("07", "Реалізувати сторінку результатів і функцію teacher review"),
    ("08", "Протестувати систему на demo-сценаріях і перевірити коректність роботи"),
]

y = I(1.65)
for num, text in tasks:
    add_rect(sl, I(0.55), y, I(0.55), I(0.42), fill_color=TEAL)
    add_textbox(sl, num, I(0.55), y, I(0.55), I(0.42),
                font_size=Pt(13), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    add_textbox(sl, text, I(1.18), y + I(0.05), I(11.5), I(0.36),
                font_size=Pt(13), color=SLATE)
    y += I(0.55)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 6 — Технологічний стек
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "ТЕХНОЛОГІЇ")
slide_title(sl, "Технологічний стек")
divider(sl, I(1.48))

stacks = [
    ("Frontend",  TEAL,    TEAL_PALE,  ["Next.js 15",  "React", "TypeScript", "TailwindCSS"]),
    ("Backend",   SLATE,   SLATE_L,    ["Node.js / Express", "TypeScript", "Prisma ORM", "JWT / bcrypt"]),
    ("Database",  TEAL,    TEAL_PALE,  ["PostgreSQL"]),
    ("ML Service",RGBColor(0x7c,0x3a,0xed), RGBColor(0xed,0xe9,0xfe),
                                        ["Python / FastAPI", "XLM-RoBERTa", "TF-IDF + LinearSVC", "scikit-learn / transformers"]),
    ("DevOps",    SLATE,   SLATE_L,    ["Docker / Compose", "Monorepo (npm workspaces)"]),
]

x = I(0.55)
col_w = I(2.46)
for title, tc, bg, items in stacks:
    h = I(0.38) + len(items) * I(0.38)
    add_rect(sl, x, I(1.62), col_w, h + I(0.5), fill_color=bg)
    add_rect(sl, x, I(1.62), col_w, I(0.44), fill_color=tc)
    add_textbox(sl, title, x, I(1.62), col_w, I(0.44),
                font_size=Pt(13), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    y = I(2.14)
    for item in items:
        add_textbox(sl, f"• {item}", x + I(0.12), y, col_w - I(0.24), I(0.34),
                    font_size=Pt(11.5), color=SLATE)
        y += I(0.36)
    x += col_w + I(0.12)

# bottom note
add_textbox(sl,
    "Спільна бізнес-логіка (типи, константи, утиліти) виділена в окремий пакет core/ і shared між frontend та backend.",
    I(0.55), I(6.1), I(12.1), I(0.4),
    font_size=Pt(11.5), italic=True, color=SLATE_MID)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 7 — Архітектура
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "АРХІТЕКТУРА")
slide_title(sl, "Архітектура системи")
divider(sl, I(1.48))

# 3-layer architecture diagram (left half)
layers = [
    ("Студент / Викладач",       WHITE,    SLATE,    I(0.6),  I(1.7),  I(4.5), I(0.5)),
    ("Frontend  Next.js",        TEAL_PALE,TEAL_DARK,I(0.6),  I(2.6),  I(4.5), I(0.56)),
    ("Backend  Express + Prisma",SLATE_L,  SLATE,    I(0.6),  I(3.55), I(4.5), I(0.56)),
    ("PostgreSQL",               TEAL_PALE,TEAL_DARK,I(0.6),  I(4.5),  I(2.0), I(0.5)),
    ("ML Service  FastAPI",      RGBColor(0xed,0xe9,0xfe),
                                 RGBColor(0x7c,0x3a,0xed),
                                           I(3.1),  I(4.5),  I(2.0), I(0.5)),
]
for text, bg, tc, l, t, w, h in layers:
    add_rect(sl, l, t, w, h, fill_color=bg)
    add_textbox(sl, text, l, t, w, h, font_size=Pt(13.5), bold=True, color=tc, align=PP_ALIGN.CENTER)

# arrows between layers
for y_pos in [I(2.25), I(3.2), I(4.15)]:
    add_textbox(sl, "▼", I(2.62), y_pos, I(0.6), I(0.3),
                font_size=Pt(14), color=TEAL, align=PP_ALIGN.CENTER)

# Labels beside arrows
add_textbox(sl, "REST API",    I(3.3), I(3.22), I(1.8), I(0.3), font_size=Pt(10.5), italic=True, color=SLATE_MID)
add_textbox(sl, "Prisma ORM",  I(3.3), I(4.17), I(1.8), I(0.3), font_size=Pt(10.5), italic=True, color=SLATE_MID)
add_textbox(sl, "HTTP /predict",I(3.3),I(4.85), I(2.0), I(0.3), font_size=Pt(10.5), italic=True, color=SLATE_MID)

# Right half — open-ended flow
add_rect(sl, I(6.2), I(1.62), I(6.6), I(5.3), fill_color=SLATE_L)
add_textbox(sl, "Потік відкритої відповіді", I(6.4), I(1.72), I(6.2), I(0.38),
            font_size=Pt(13), bold=True, color=SLATE)

flow_steps = [
    ("1  Студент вводить текст",     TEAL_PALE, TEAL_DARK),
    ("2  Typing tracker фіксує події",TEAL_PALE, TEAL_DARK),
    ("3  Backend зберігає відповідь", SLATE_L,   SLATE),
    ("4  ML-сервіс аналізує текст",   RGBColor(0xed,0xe9,0xfe), RGBColor(0x7c,0x3a,0xed)),
    ("5  Chunk-level результат",      TEAL_PALE, TEAL_DARK),
    ("6  Teacher review + оцінка",    TEAL_PALE, TEAL_DARK),
]
y = I(2.22)
for text, bg, tc in flow_steps:
    add_rect(sl, I(6.35), y, I(6.3), I(0.46), fill_color=bg)
    add_textbox(sl, text, I(6.45), y + I(0.06), I(6.1), I(0.34),
                font_size=Pt(12.5), color=tc)
    y += I(0.6)
    if y < I(5.9):
        add_textbox(sl, "▼", I(9.4), y - I(0.25), I(0.4), I(0.25),
                    font_size=Pt(11), color=TEAL, align=PP_ALIGN.CENTER)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 8 — Функціональні можливості
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "ФУНКЦІОНАЛЬНІСТЬ")
slide_title(sl, "Функціональні можливості платформи")
divider(sl, I(1.48))

modules = [
    ("Модуль тестування", TEAL, TEAL_PALE, [
        "Кілька типів питань",
        "Авто-перевірка закритих",
        "Таймер і строгий режим",
        "Перемішування питань",
        "Один або кілька спроб",
    ]),
    ("AI-аналіз тексту", RGBColor(0x7c,0x3a,0xed), RGBColor(0xed,0xe9,0xfe), [
        "Probability + label",
        "Chunk-level analysis",
        "Disagreement signals",
        "Модель: XLM-RoBERTa",
        "+ TF-IDF ансамбль",
    ]),
    ("Поведінковий аналіз", AMBER, AMBER_PAL, [
        "Typing history timeline",
        "Paste events",
        "Паузи > 3 с",
        "Редагування / видалення",
        "Тривалість написання",
    ]),
    ("Teacher Review", GREEN, GREEN_PAL, [
        "Перегляд всіх submissions",
        "Ручне виставлення балів",
        "Feedback для студента",
        "Перегляд AI-сигналів",
        "Фінальне рішення",
    ]),
]

x = I(0.55)
for title, tc, bg, items in modules:
    add_rect(sl, x, I(1.62), I(3.1), I(4.7), fill_color=bg)
    add_rect(sl, x, I(1.62), I(3.1), I(0.46), fill_color=tc)
    add_textbox(sl, title, x, I(1.62), I(3.1), I(0.46),
                font_size=Pt(13), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    y = I(2.18)
    for item in items:
        add_textbox(sl, f"• {item}", x + I(0.12), y, I(2.86), I(0.34),
                    font_size=Pt(12), color=SLATE)
        y += I(0.37)
    x += I(3.22)

# bottom — flashcards tag
add_rect(sl, I(0.55), I(6.5), I(4.5), I(0.42), fill_color=SLATE_L)
add_textbox(sl, "Додатковий модуль: Flashcards — самостійна підготовка студентів",
            I(0.7), I(6.52), I(10.0), I(0.38), font_size=Pt(12.5), italic=True, color=SLATE_MID)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 9 — Як працює AI + behavioral analysis
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "ML PIPELINE")
slide_title(sl, "Як працює AI + поведінковий аналіз")
divider(sl, I(1.48))

# Left — pipeline steps
pipeline = [
    ("1", "Студент вводить відповідь",        "Клієнт фіксує кожен keystroke,\npaste event, паузу"),
    ("2", "Typing history надсилається\nна backend разом з відповіддю",  "JSON: масив подій з timestamp"),
    ("3", "Backend передає текст\nна ML-сервіс",           "POST /predict → FastAPI"),
    ("4", "ML: XLM-RoBERTa\nаналізує чанки тексту",       "Mean aggregation по чанках\n≈120–180 слів"),
    ("5", "TF-IDF ансамбль\nпідтверджує результат",        "LinearSVC: 5 binary classifiers"),
    ("6", "Ensemble score → verdict",          "Threshold 0.65 → AI/Human/Uncertain"),
]

y = I(1.65)
for num, title, detail in pipeline:
    add_rect(sl, I(0.55), y, I(0.46), I(0.46), fill_color=TEAL)
    add_textbox(sl, num, I(0.55), y, I(0.46), I(0.46),
                font_size=Pt(13), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    add_textbox(sl, title,  I(1.1), y,          I(3.8), I(0.28), font_size=Pt(12.5), bold=True, color=SLATE)
    add_textbox(sl, detail, I(1.1), y + I(0.27),I(3.8), I(0.28), font_size=Pt(11),   color=SLATE_MID, italic=True)
    y += I(0.72)

# Right — metrics box
add_rect(sl, I(5.7), I(1.65), I(7.1), I(5.0), fill_color=SLATE_L)
add_textbox(sl, "Метрики моделей (test set, v9 corpus)", I(5.85), I(1.75), I(6.8), I(0.38),
            font_size=Pt(13), bold=True, color=SLATE)

metrics = [
    ("TF-IDF LinearSVC (human vs gemini_gen)",    "F1 = 0.9972",  "ROC-AUC = 1.0"),
    ("TF-IDF LinearSVC (human vs gpt_gen)",       "F1 = 0.9997",  "ROC-AUC = 1.0"),
    ("TF-IDF LinearSVC (human vs gemini_para)",   "F1 = 0.9986",  "ROC-AUC = 1.0"),
    ("XLM-RoBERTa (cross-model transfer)",        "F1 = 0.9847",  ""),
]
y = I(2.25)
for label, m1, m2 in metrics:
    add_rect(sl, I(5.85), y, I(6.8), I(0.76), fill_color=WHITE)
    add_textbox(sl, label, I(6.0), y + I(0.04), I(6.5), I(0.28), font_size=Pt(11.5), color=SLATE)
    add_textbox(sl, m1, I(6.0), y + I(0.36), I(3.0), I(0.28), font_size=Pt(12.5), bold=True, color=TEAL)
    if m2:
        add_textbox(sl, m2, I(9.1), y + I(0.36), I(3.5), I(0.28), font_size=Pt(12.5), bold=True, color=TEAL_DARK)
    y += I(0.9)

add_textbox(sl,
    "«Система аналізує не лише те, що написано, а й те, як відповідь була створена.»",
    I(5.7), I(6.3), I(7.1), I(0.5),
    font_size=Pt(12.5), italic=True, color=TEAL_DARK)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 10 — Dataset
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "ДАТАСЕТ")
slide_title(sl, "Навчальний корпус для ML-моделі")
divider(sl, I(1.48))

# Stats boxes top row
stats = [
    ("36 526",    "текстів у корпусі"),
    ("8 890",     "унікальних джерел"),
    ("5",         "класи текстів"),
    ("≈ 650",     "слів середній текст"),
]
x = I(0.55)
for val, label in stats:
    add_rect(sl, x, I(1.65), I(2.9), I(1.0), fill_color=TEAL_PALE)
    add_textbox(sl, val,   x, I(1.75), I(2.9), I(0.44), font_size=Pt(26), bold=True, color=TEAL_DARK, align=PP_ALIGN.CENTER)
    add_textbox(sl, label, x, I(2.2),  I(2.9), I(0.34), font_size=Pt(11), color=SLATE_MID, align=PP_ALIGN.CENTER)
    x += I(3.05)

# Classes
add_textbox(sl, "Класи текстів:", I(0.55), I(2.85), I(12.0), I(0.35), font_size=Pt(13), bold=True, color=SLATE)
classes = [
    ("human",              "9 890",  TEAL,    TEAL_PALE),
    ("gemini_generation",  "8 890",  RGBColor(0x7c,0x3a,0xed), RGBColor(0xed,0xe9,0xfe)),
    ("gpt_generation",     "8 890",  AMBER,   AMBER_PAL),
    ("gemini_paraphrase",  "8 890",  RED_MID, RED_PALE),
    ("gemini_humanized",   "966",    SLATE,   SLATE_L),
]
x = I(0.55)
for cls, cnt, tc, bg in classes:
    w = I(2.46)
    add_rect(sl, x, I(3.28), w, I(0.8), fill_color=bg)
    add_rect(sl, x, I(3.28), w, I(0.12), fill_color=tc)
    add_textbox(sl, cls, x + I(0.08), I(3.42), w - I(0.16), I(0.32), font_size=Pt(10.5), bold=True, color=tc)
    add_textbox(sl, cnt, x + I(0.08), I(3.74), w - I(0.16), I(0.28), font_size=Pt(11),   color=SLATE)
    x += w + I(0.08)

# Split info
add_textbox(sl, "Розбиття (grouped by source_id):", I(0.55), I(4.28), I(12.0), I(0.35), font_size=Pt(13), bold=True, color=SLATE)
splits = [("Train", "25 554", TEAL), ("Validation", "3 666", TEAL_DARK), ("Test", "7 306", SLATE)]
x = I(0.55)
for name, cnt, col in splits:
    add_rect(sl, x, I(4.72), I(3.8), I(0.7), fill_color=col)
    add_textbox(sl, f"{name}  {cnt}", x, I(4.72), I(3.8), I(0.7),
                font_size=Pt(14), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    x += I(4.0)

add_textbox(sl,
    "Групове розбиття гарантує, що тексти одного джерела не потрапляють до різних вибірок (no leakage).",
    I(0.55), I(5.6), I(12.1), I(0.4), font_size=Pt(12), italic=True, color=SLATE_MID)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 11 — Демо сценарій
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "ДЕМОНСТРАЦІЯ")
slide_title(sl, "Демонстраційний сценарій")
divider(sl, I(1.48))

steps = [
    ("Логін",            "Викладач входить у систему"),
    ("Перегляд тестів",  "Список публічних та власних тестів"),
    ("Студент стартує",  "Лобі → таймер → відповіді"),
    ("Відкрита відповідь","Typing tracker активний"),
    ("Submit",           "Backend → ML-сервіс аналіз"),
    ("Teacher review",   "AI probability + typing timeline + оцінка"),
]

x = I(0.55)
step_w = I(2.06)
for i, (title, detail) in enumerate(steps):
    # connector line (except after last)
    if i < len(steps) - 1:
        add_rect(sl, x + step_w, I(2.15), I(0.12), I(0.08), fill_color=TEAL)
    add_rect(sl, x, I(1.7), step_w, I(1.3), fill_color=TEAL_PALE)
    add_rect(sl, x, I(1.7), step_w, I(0.38), fill_color=TEAL)
    # step number
    num_box = sl.shapes.add_shape(9, x + step_w - I(0.38), I(1.54), I(0.38), I(0.38))
    num_box.fill.solid(); num_box.fill.fore_color.rgb = SLATE
    num_box.line.fill.background()
    add_textbox(sl, str(i+1), x + step_w - I(0.38), I(1.54), I(0.38), I(0.38),
                font_size=Pt(11), bold=True, color=WHITE, align=PP_ALIGN.CENTER)

    add_textbox(sl, title,  x + I(0.1), I(1.74), step_w - I(0.2), I(0.36),
                font_size=Pt(12), bold=True, color=WHITE)
    add_textbox(sl, detail, x + I(0.1), I(2.12), step_w - I(0.2), I(0.72),
                font_size=Pt(11.5), color=SLATE)
    x += step_w + I(0.14)

# Strict mode demo callout
add_rect(sl, I(0.55), I(3.2), I(12.1), I(0.9), fill_color=RED_PALE)
add_rect(sl, I(0.55), I(3.2), I(0.06), I(0.9), fill_color=RED_MID)
add_textbox(sl, "Демо: строгий режим",
            I(0.75), I(3.26), I(3.5), I(0.35), font_size=Pt(13), bold=True, color=RED_MID)
add_textbox(sl, "При переході на іншу вкладку під час тесту — сесія закривається автоматично, відповіді надсилаються, викладач бачить здачу зі статусом «строгий вихід».",
            I(0.75), I(3.58), I(11.7), I(0.4), font_size=Pt(12), color=SLATE)

# Screenshot placeholders
ph_labels = [
    "Список тестів / картки",
    "Сторінка проходження тесту",
    "Results: AI probability + typing timeline",
]
x = I(0.55)
for label in ph_labels:
    add_rect(sl, x, I(4.3), I(3.9), I(2.8), fill_color=SLATE_L)
    add_textbox(sl, "[ SCREENSHOT ]", x, I(5.1), I(3.9), I(0.4),
                font_size=Pt(14), color=SLATE_MID, align=PP_ALIGN.CENTER)
    add_textbox(sl, label, x, I(5.6), I(3.9), I(0.38),
                font_size=Pt(10.5), italic=True, color=SLATE_MID, align=PP_ALIGN.CENTER)
    x += I(4.08)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 12 — Демонстрація (відео/скріни)
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, SLATE)
accent_bar(sl, color=TEAL)
bottom_bar(sl, color=TEAL)

add_textbox(sl, "Відеодемонстрація", I(0.6), I(0.9), I(12.1), I(0.65),
            font_size=Pt(32), bold=True, color=WHITE)
add_textbox(sl, "Повний цикл роботи Inspectra", I(0.6), I(1.55), I(12.1), I(0.45),
            font_size=Pt(18), italic=True, color=TEAL_PALE)

# Big video placeholder
add_rect(sl, I(0.6), I(2.1), I(8.5), I(4.8), fill_color=RGBColor(0x0f, 0x17, 0x2a))
add_textbox(sl, "▶  VIDEO PLACEHOLDER", I(0.6), I(4.1), I(8.5), I(0.7),
            font_size=Pt(22), color=TEAL_PALE, align=PP_ALIGN.CENTER, bold=True)
add_textbox(sl, "Вставте відео вручну перед захистом", I(0.6), I(4.8), I(8.5), I(0.38),
            font_size=Pt(12), italic=True, color=SLATE_MID, align=PP_ALIGN.CENTER)

# Right side thumbnails
thumbs = [
    "Головна сторінка /\nСписок тестів",
    "Сторінка результатів\nAI probability",
    "Typing timeline\nChunk analysis",
]
y = I(2.1)
for label in thumbs:
    add_rect(sl, I(9.35), y, I(3.55), I(1.42), fill_color=RGBColor(0x1e, 0x29, 0x3b))
    add_textbox(sl, "[ SCREENSHOT ]", I(9.35), y + I(0.48), I(3.55), I(0.35),
                font_size=Pt(11), color=SLATE_MID, align=PP_ALIGN.CENTER)
    add_textbox(sl, label, I(9.35), y + I(0.88), I(3.55), I(0.45),
                font_size=Pt(10.5), color=TEAL_PALE, align=PP_ALIGN.CENTER, italic=True)
    y += I(1.6)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 13 — Результати реалізації
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "РЕЗУЛЬТАТИ")
slide_title(sl, "Що реалізовано")
divider(sl, I(1.48))

results = [
    ("Full-stack платформа",      "Next.js + Express + PostgreSQL + ML-сервіс, Docker Compose"),
    ("Модуль тестування",         "5 типів питань, авто-перевірка, таймер, строгий режим, ліміт спроб"),
    ("AI-детекція тексту",        "XLM-RoBERTa + TF-IDF ensemble, chunk-level analysis, F1 > 0.98"),
    ("Typing behavior tracking",  "Keystroke events, paste detection, timeline, writing duration"),
    ("Teacher review",            "Перегляд submissions, AI-сигнали, ручне оцінювання, feedback"),
    ("Flashcards module",         "Набори карток, навчальні режими (вивчення, запис, відповідність, тест)"),
    ("Demo data",                 "Seed: тести, студент/викладач, demo submissions з AI і людськими відповідями"),
]
y = I(1.65)
for title, detail in results:
    # checkmark
    add_rect(sl, I(0.55), y + I(0.07), I(0.36), I(0.36), fill_color=TEAL)
    add_textbox(sl, "✓", I(0.55), y + I(0.04), I(0.36), I(0.38),
                font_size=Pt(14), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    add_textbox(sl, title,  I(1.0),  y,          I(3.2),  I(0.28), font_size=Pt(13), bold=True, color=SLATE)
    add_textbox(sl, detail, I(1.0),  y + I(0.28),I(11.6), I(0.28), font_size=Pt(12), color=SLATE_MID)
    y += I(0.66)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 14 — Обмеження та перспективи
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "ОБМЕЖЕННЯ ТА РОЗВИТОК")
slide_title(sl, "Обмеження системи та напрями розвитку")
divider(sl, I(1.48))

# Left — limitations
add_rect(sl, I(0.55), I(1.62), I(5.9), I(5.0), fill_color=RED_PALE)
add_rect(sl, I(0.55), I(1.62), I(5.9), I(0.44), fill_color=RED_MID)
add_textbox(sl, "Обмеження", I(0.55), I(1.62), I(5.9), I(0.44),
            font_size=Pt(14), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
limits = [
    "AI-детектор може помилятися на коротких текстах",
    "Paste event — сигнал, а не доказ порушення",
    "Система не карає автоматично",
    "Фінальне рішення залишається за викладачем",
    "Відсутня рольова модель (ролі на рівні логіки)",
    "Авторизація базова (JWT без refresh token)",
]
bullet_list(sl, limits, I(0.72), I(2.18), I(5.56), I(4.0),
            font_size=Pt(12.5), color=SLATE, spacing=I(0.44))

# Right — future
add_rect(sl, I(6.85), I(1.62), I(5.9), I(5.0), fill_color=TEAL_PALE)
add_rect(sl, I(6.85), I(1.62), I(5.9), I(0.44), fill_color=TEAL)
add_textbox(sl, "Напрями розвитку", I(6.85), I(1.62), I(5.9), I(0.44),
            font_size=Pt(14), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
future = [
    "Покращення ML-моделі, fine-tuning",
    "Розширений explainability (token attribution)",
    "Повноцінна рольова модель користувачів",
    "Детальніша аналітика для викладача",
    "Інтеграція з LMS (Moodle, Google Classroom)",
    "JWT refresh token, покращена безпека",
]
bullet_list(sl, future, I(7.0), I(2.18), I(5.56), I(4.0),
            font_size=Pt(12.5), color=SLATE, spacing=I(0.44))

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 15 — Висновки
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, WHITE)
accent_bar(sl)
bottom_bar(sl)
section_tag(sl, "ВИСНОВКИ")
slide_title(sl, "Висновки")
divider(sl, I(1.48))

conclusions = [
    "Розроблено вебплатформу Inspectra для підтримки академічної доброчесності.",
    "Реалізовано модуль тестування з 5 типами питань, таймером і строгим режимом.",
    "Інтегровано AI-аналіз відкритих відповідей (XLM-RoBERTa + TF-IDF, F1 > 0.98 на test set).",
    "Реалізовано поведінковий аналіз: typing history, paste events, writing duration.",
    "Система надає викладачу аналітичні сигнали, але не замінює його рішення.",
]
y = I(1.72)
for i, text in enumerate(conclusions):
    add_rect(sl, I(0.55), y, I(0.46), I(0.46), fill_color=TEAL)
    add_textbox(sl, str(i+1), I(0.55), y, I(0.46), I(0.46),
                font_size=Pt(13), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    add_textbox(sl, text, I(1.12), y + I(0.06), I(11.5), I(0.36),
                font_size=Pt(14), color=SLATE)
    y += I(0.66)

# Final phrase
add_rect(sl, I(0.55), I(5.58), I(12.1), I(1.0), fill_color=TEAL_PALE)
add_rect(sl, I(0.55), I(5.58), I(0.06), I(1.0), fill_color=TEAL)
add_textbox(sl,
    "«Inspectra робить перевірку відкритих відповідей більш прозорою,\nструктурованою та обґрунтованою.»",
    I(0.75), I(5.68), I(11.8), I(0.75),
    font_size=Pt(15), italic=True, color=TEAL_DARK)

# ═══════════════════════════════════════════════════════════════════════════════
# SLIDE 16 — Дякую
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(BLANK)
slide_bg(sl, SLATE)
add_rect(sl, 0, 0, W, Inches(0.08), fill_color=TEAL)
add_rect(sl, 0, H - Inches(0.08), W, Inches(0.08), fill_color=TEAL)

add_textbox(sl, "INSPECTRA", I(0.6), I(1.2), I(12.1), I(0.8),
            font_size=Pt(52), bold=True, color=TEAL, align=PP_ALIGN.CENTER)
add_textbox(sl, "Дякую за увагу!", I(0.6), I(2.1), I(12.1), I(0.7),
            font_size=Pt(34), bold=True, color=WHITE, align=PP_ALIGN.CENTER)

add_rect(sl, I(4.5), I(3.0), I(4.3), I(0.04), fill_color=TEAL)

add_textbox(sl, "Готовий відповісти на запитання", I(0.6), I(3.2), I(12.1), I(0.42),
            font_size=Pt(16), color=TEAL_PALE, align=PP_ALIGN.CENTER, italic=True)

add_textbox(sl, "GitHub / Demo:  [ вставте посилання ]",
            I(0.6), I(4.4), I(12.1), I(0.4),
            font_size=Pt(13), color=SLATE_MID, align=PP_ALIGN.CENTER)

add_textbox(sl, "[ПІБ] · [Університет] · 2025",
            I(0.6), I(6.8), I(12.1), I(0.35),
            font_size=Pt(11), color=SLATE_MID, align=PP_ALIGN.CENTER)

# ── Save ─────────────────────────────────────────────────────────────────────
prs.save(OUT)
print(f"Saved: {OUT}")
print(f"Slides: {len(prs.slides)}")
