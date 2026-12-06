#!/usr/bin/env python3
"""Generate Tkach_Inspectra_explanatory_note_FINAL.docx"""

import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

BASE = '/Users/maksymtkach/Documents/Projects/ai-detection-paper/research/paper'
DIAG = os.path.join(BASE, 'diagrams')
SHOT = os.path.join(BASE, 'screenshots')
OUT  = os.path.join(BASE, 'Tkach_Inspectra_explanatory_note_FINAL.docx')

TNR = 'Times New Roman'

# ─── LOW-LEVEL HELPERS ────────────────────────────────────────────────────────

def rFonts_set(run, name):
    rPr = run._r.get_or_add_rPr()
    rf = rPr.find(qn('w:rFonts'))
    if rf is None:
        rf = OxmlElement('w:rFonts')
        rPr.insert(0, rf)
    for attr in ('w:ascii','w:hAnsi','w:cs','w:eastAsia'):
        rf.set(qn(attr), name)

def fmt_run(run, size=14, bold=None, italic=None, name=TNR):
    run.font.name = name
    run.font.size = Pt(size)
    if bold is not None:  run.bold = bold
    if italic is not None: run.italic = italic
    rFonts_set(run, name)

def fmt_para(p, align=WD_ALIGN_PARAGRAPH.JUSTIFY,
             fi=1.25, li=None, sb=0, sa=0, ls=1.5):
    pf = p.paragraph_format
    pf.alignment = align
    pf.first_line_indent = Cm(fi) if fi else Cm(0)
    if li is not None: pf.left_indent = Cm(li)
    pf.space_before = Pt(sb)
    pf.space_after  = Pt(sa)
    pf.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
    pf.line_spacing = ls

def add_body(doc, text, fi=1.25, bold=False):
    p = doc.add_paragraph()
    r = p.add_run(text)
    fmt_run(r, bold=bold)
    fmt_para(p, fi=fi)
    return p

def add_center(doc, text, size=14, bold=False, sb=0, sa=0):
    p = doc.add_paragraph()
    r = p.add_run(text)
    fmt_run(r, size=size, bold=bold)
    fmt_para(p, align=WD_ALIGN_PARAGRAPH.CENTER, fi=0, sb=sb, sa=sa)
    return p

def add_left(doc, text, size=14, bold=False, fi=0, sb=0, sa=0):
    p = doc.add_paragraph()
    r = p.add_run(text)
    fmt_run(r, size=size, bold=bold)
    fmt_para(p, align=WD_ALIGN_PARAGRAPH.LEFT, fi=fi, sb=sb, sa=sa)
    return p

def add_empty(doc):
    p = doc.add_paragraph()
    fmt_para(p, fi=0)
    return p

# ─── CHAPTER / SECTION HEADINGS ───────────────────────────────────────────────

def add_chapter(doc, rozd_num, title, toc_style='Heading 1'):
    """РОЗДІЛ N\nТИТУЛ — centered bold uppercase, new page, Heading 1 for TOC."""
    doc.add_page_break()
    # "РОЗДІЛ N" line — not in TOC
    p1 = doc.add_paragraph()
    r1 = p1.add_run(f'РОЗДІЛ {rozd_num}')
    fmt_run(r1, bold=True)
    fmt_para(p1, align=WD_ALIGN_PARAGRAPH.CENTER, fi=0, sb=0, sa=0)
    # Title line — Heading 1 for TOC
    p2 = doc.add_paragraph(style=toc_style)
    r2 = p2.add_run(title.upper())
    fmt_run(r2, bold=True)
    fmt_para(p2, align=WD_ALIGN_PARAGRAPH.CENTER, fi=0, sb=0, sa=12)
    return p2

def add_unnumbered_chapter(doc, title, toc_style='Heading 1'):
    """ВСТУП, ВИСНОВКИ, СПИСОК ДЖЕРЕЛ, ДОДАТКИ — new page."""
    doc.add_page_break()
    p = doc.add_paragraph(style=toc_style)
    r = p.add_run(title.upper())
    fmt_run(r, bold=True)
    fmt_para(p, align=WD_ALIGN_PARAGRAPH.CENTER, fi=0, sb=0, sa=12)
    return p

def add_section(doc, num, title, toc_style='Heading 2'):
    """1.1. Назва підрозділу — bold from indent."""
    p = doc.add_paragraph(style=toc_style)
    r = p.add_run(f'{num} {title}')
    fmt_run(r, bold=True)
    fmt_para(p, fi=1.25, sb=6, sa=6)
    return p

def add_subsection(doc, num, title, toc_style='Heading 3'):
    """1.2.1. Назва пункту — bold from indent."""
    p = doc.add_paragraph(style=toc_style)
    r = p.add_run(f'{num} {title}')
    fmt_run(r, bold=True)
    fmt_para(p, fi=1.25, sb=3, sa=3)
    return p

def add_conclusions_heading(doc, text):
    """Висновки до розділу N — bold from indent, no TOC."""
    p = doc.add_paragraph()
    r = p.add_run(text)
    fmt_run(r, bold=True)
    fmt_para(p, fi=1.25, sb=6, sa=6)
    return p

# ─── FIGURES & TABLES ─────────────────────────────────────────────────────────

def add_fig(doc, path, caption, w=14.5):
    p_i = doc.add_paragraph()
    fmt_para(p_i, align=WD_ALIGN_PARAGRAPH.CENTER, fi=0, sb=6, sa=3)
    ri = p_i.add_run()
    if os.path.exists(path):
        ri.add_picture(path, width=Cm(w))
    else:
        ri.text = f'[ЗОБРАЖЕННЯ ВІДСУТНЄ: {os.path.basename(path)}]'
        fmt_run(ri, size=11, italic=True)
    p_c = doc.add_paragraph()
    rc = p_c.add_run(caption)
    fmt_run(rc)
    fmt_para(p_c, align=WD_ALIGN_PARAGRAPH.CENTER, fi=0, sb=3, sa=6)
    return p_c

def add_placeholder_fig(doc, desc, caption):
    p_i = doc.add_paragraph()
    fmt_para(p_i, align=WD_ALIGN_PARAGRAPH.CENTER, fi=0, sb=6, sa=3)
    pPr = p_i._p.get_or_add_pPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), 'F0F0F0')
    pPr.append(shd)
    ri = p_i.add_run(f'[ {desc} ]')
    fmt_run(ri, size=11, italic=True)
    p_c = doc.add_paragraph()
    rc = p_c.add_run(caption)
    fmt_run(rc)
    fmt_para(p_c, align=WD_ALIGN_PARAGRAPH.CENTER, fi=0, sb=3, sa=6)
    return p_c

def add_tbl_caption(doc, caption):
    p = doc.add_paragraph()
    r = p.add_run(caption)
    fmt_run(r)
    fmt_para(p, align=WD_ALIGN_PARAGRAPH.LEFT, fi=0, sb=6, sa=3)
    return p

def add_simple_table(doc, headers, rows, caption=None):
    if caption:
        add_tbl_caption(doc, caption)
    tbl = doc.add_table(rows=1+len(rows), cols=len(headers))
    tbl.style = 'Table Grid'
    # header row
    hrow = tbl.rows[0]
    for i, h in enumerate(headers):
        c = hrow.cells[i]
        c.text = h
        for p in c.paragraphs:
            for r in p.runs:
                fmt_run(r, size=12, bold=True)
            fmt_para(p, align=WD_ALIGN_PARAGRAPH.CENTER, fi=0)
    # data rows
    for ri, row in enumerate(rows):
        drow = tbl.rows[ri+1]
        for ci, val in enumerate(row):
            c = drow.cells[ci]
            c.text = str(val)
            for p in c.paragraphs:
                for r in p.runs:
                    fmt_run(r, size=12)
                fmt_para(p, fi=0)
    # space after
    p = doc.add_paragraph()
    fmt_para(p, fi=0, sb=0, sa=6)
    return tbl

# ─── PAGE NUMBER HEADER ───────────────────────────────────────────────────────

def add_page_numbers(doc):
    """Add right-aligned page number field to document default header."""
    section = doc.sections[0]
    header = section.header
    for p in header.paragraphs:
        p.clear()
    para = header.paragraphs[0] if header.paragraphs else header.add_paragraph()
    fmt_para(para, align=WD_ALIGN_PARAGRAPH.RIGHT, fi=0, sb=0, sa=0, ls=1.0)
    run = para.add_run()
    fmt_run(run, size=14)
    for ftype in ('begin', None, 'end'):
        if ftype in ('begin', 'end'):
            fc = OxmlElement('w:fldChar')
            fc.set(qn('w:fldCharType'), ftype)
            run._r.append(fc)
        else:
            it = OxmlElement('w:instrText')
            it.set(qn('xml:space'), 'preserve')
            it.text = ' PAGE '
            run._r.append(it)

# ─── TOC FIELD ────────────────────────────────────────────────────────────────

def add_toc_field(doc):
    p = doc.add_paragraph()
    fmt_para(p, fi=0)
    run = p.add_run()
    fmt_run(run, size=14)
    fldChar1 = OxmlElement('w:fldChar')
    fldChar1.set(qn('w:fldCharType'), 'begin')
    instr = OxmlElement('w:instrText')
    instr.set(qn('xml:space'), 'preserve')
    instr.text = ' TOC \\o "1-3" \\h \\z \\u '
    fldChar2 = OxmlElement('w:fldChar')
    fldChar2.set(qn('w:fldCharType'), 'separate')
    fldChar3 = OxmlElement('w:fldChar')
    fldChar3.set(qn('w:fldCharType'), 'end')
    run._r.extend([fldChar1, instr, fldChar2, fldChar3])
    note = p.add_run('  [Оновіть поле у Word: клік правою кнопкою → Оновити поле]')
    fmt_run(note, size=10, italic=True)
    return p

# ─── DOCUMENT SETUP ───────────────────────────────────────────────────────────

def setup_doc():
    doc = Document()
    # Page margins per methodical guidelines
    for section in doc.sections:
        section.page_width  = Cm(21.0)
        section.page_height = Cm(29.7)
        section.left_margin   = Cm(2.5)
        section.right_margin  = Cm(1.5)
        section.top_margin    = Cm(2.0)
        section.bottom_margin = Cm(2.0)

    # Override Normal style
    normal = doc.styles['Normal']
    normal.font.name = TNR
    normal.font.size = Pt(14)
    pf = normal.paragraph_format
    pf.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
    pf.line_spacing = 1.5
    pf.space_before = Pt(0)
    pf.space_after  = Pt(0)
    pf.first_line_indent = Cm(1.25)
    pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

    # Override Heading 1
    h1 = doc.styles['Heading 1']
    h1.base_style = doc.styles['Normal']
    h1.font.name  = TNR; h1.font.size = Pt(14)
    h1.font.bold  = True; h1.font.color.rgb = RGBColor(0,0,0)
    h1pf = h1.paragraph_format
    h1pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
    h1pf.first_line_indent = Cm(0)
    h1pf.space_before = Pt(0); h1pf.space_after = Pt(12)
    h1pf.keep_with_next = True
    h1pf.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
    h1pf.line_spacing = 1.5

    # Override Heading 2
    h2 = doc.styles['Heading 2']
    h2.base_style = doc.styles['Normal']
    h2.font.name  = TNR; h2.font.size = Pt(14)
    h2.font.bold  = True; h2.font.color.rgb = RGBColor(0,0,0)
    h2pf = h2.paragraph_format
    h2pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    h2pf.first_line_indent = Cm(1.25)
    h2pf.space_before = Pt(6); h2pf.space_after = Pt(6)
    h2pf.keep_with_next = True
    h2pf.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
    h2pf.line_spacing = 1.5

    # Override Heading 3
    h3 = doc.styles['Heading 3']
    h3.base_style = doc.styles['Normal']
    h3.font.name  = TNR; h3.font.size = Pt(14)
    h3.font.bold  = True; h3.font.color.rgb = RGBColor(0,0,0)
    h3pf = h3.paragraph_format
    h3pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    h3pf.first_line_indent = Cm(1.25)
    h3pf.space_before = Pt(3); h3pf.space_after = Pt(3)
    h3pf.keep_with_next = True
    h3pf.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
    h3pf.line_spacing = 1.5

    return doc


# ═══════════════════════════════════════════════════════════════════════════════
#  TITLE PAGE
# ═══════════════════════════════════════════════════════════════════════════════

def add_title_page(doc):
    add_center(doc, 'Міністерство освіти і науки України', bold=True)
    add_center(doc, 'Чернівецький національний університет імені Юрія Федьковича', bold=True)
    add_empty(doc)
    add_center(doc, 'Навчально-науковий інститут фізико-технічних та комп\u2019ютерних наук')
    add_center(doc, 'Кафедра програмного забезпечення комп\u2019ютерних систем')
    for _ in range(7): add_empty(doc)
    add_center(doc, 'ПОЯСНЮВАЛЬНА ЗАПИСКА', bold=True, size=16, sb=0, sa=0)
    add_center(doc, 'до кваліфікаційної роботи бакалавра')
    add_empty(doc)
    add_center(doc,
        'на тему: «Розробка методів та програмних засобів виявлення текстів,\n'
        'створених системами штучного інтелекту,\n'
        'в україномовному середовищі»',
        bold=True)
    for _ in range(5): add_empty(doc)

    # Student block (right-aligned table simulation)
    p = doc.add_paragraph()
    fmt_para(p, align=WD_ALIGN_PARAGRAPH.LEFT, fi=0, li=8.0)
    r = p.add_run('Виконав студент 4 курсу, групи 443Б\n'
                  'спеціальності 121 «Інженерія програмного забезпечення»')
    fmt_run(r)

    p2 = doc.add_paragraph()
    fmt_para(p2, align=WD_ALIGN_PARAGRAPH.LEFT, fi=0, li=8.0)
    r2 = p2.add_run('__________ Ткач Максим Валерійович')
    fmt_run(r2)

    p3 = doc.add_paragraph()
    fmt_para(p3, align=WD_ALIGN_PARAGRAPH.LEFT, fi=0, li=8.0, sb=6)
    r3 = p3.add_run('Керівник: __________ Шумиляк Лілія Михайлівна\n'
                    '[ПОТРІБНО ДОДАТИ: посада, науковий ступінь керівника]')
    fmt_run(r3)

    p4 = doc.add_paragraph()
    fmt_para(p4, align=WD_ALIGN_PARAGRAPH.LEFT, fi=0, li=8.0, sb=6)
    r4 = p4.add_run('Рецензент: __________ [ПОТРІБНО ДОДАТИ: ПІБ та посада рецензента]')
    fmt_run(r4)

    add_empty(doc)
    p5 = doc.add_paragraph()
    fmt_para(p5, align=WD_ALIGN_PARAGRAPH.LEFT, fi=0, sb=6)
    r5 = p5.add_run('До захисту допущено:\n'
                    'Протокол засідання кафедри № [ПОТРІБНО ДОДАТИ]\n'
                    'від «______» ____________ 2025 р.\n'
                    'зав.кафедри _______ [ПОТРІБНО ДОДАТИ: ПІБ зав. кафедри]')
    fmt_run(r5)

    for _ in range(4): add_empty(doc)
    add_center(doc, 'Чернівці \u2013 2025', sb=6)


# ═══════════════════════════════════════════════════════════════════════════════
#  ASSIGNMENT SHEET
# ═══════════════════════════════════════════════════════════════════════════════

def add_assignment_sheet(doc):
    doc.add_page_break()
    add_center(doc, 'ЧЕРНІВЕЦЬКИЙ НАЦІОНАЛЬНИЙ УНІВЕРСИТЕТ ІМЕНІ ЮРІЯ ФЕДЬКОВИЧА', bold=True, size=12)
    add_center(doc, 'Кафедра програмного забезпечення комп\u2019ютерних систем', size=12)
    add_empty(doc)
    p_zatverd = doc.add_paragraph()
    fmt_para(p_zatverd, align=WD_ALIGN_PARAGRAPH.LEFT, fi=0, li=9.0)
    r = p_zatverd.add_run('ЗАТВЕРДЖУЮ\nЗавідувач кафедри __________\n'
                          '[ПОТРІБНО ДОДАТИ: ПІБ зав. кафедри]\n'
                          '«______» ____________ 2025 р.')
    fmt_run(r, size=12)
    add_empty(doc)
    add_center(doc, 'ЗАВДАННЯ', bold=True, size=14)
    add_center(doc, 'НА КВАЛІФІКАЦІЙНУ РОБОТУ СТУДЕНТУ', bold=True, size=14)
    add_empty(doc)
    add_center(doc, 'Ткачу Максиму Валерійовичу', size=14)
    add_empty(doc)
    items = [
        ('1. Тема роботи: «Розробка методів та програмних засобів виявлення текстів, '
         'створених системами штучного інтелекту, в україномовному середовищі»\n'
         'Керівник роботи: Шумиляк Лілія Михайлівна, '
         '[ПОТРІБНО ДОДАТИ: посада, науковий ступінь]\n'
         'Затверджено наказом ЧНУ від «___» __________ 2025 р. № ______'),
        '2. Термін подання студентом роботи: ______________________________',
        ('3. Вихідні дані до роботи:\n'
         '   — зібрати та підготувати україномовний корпус текстів п\u2019яти класів;\n'
         '   — розробити та порівняти базові та трансформерні класифікатори;\n'
         '   — провести серію експериментів на узагальнюваність;\n'
         '   — реалізувати вебсистему Inspectra з мікросервісною архітектурою;\n'
         '   — провести тестування усіх компонентів системи.'),
        ('4. Зміст пояснювальної записки:\n'
         '   1. Аналіз предметної області та постановка задачі\n'
         '   2. Проєктування системи та моделей виявлення ШІ-згенерованих текстів\n'
         '   3. Реалізація, експериментальна перевірка та тестування системи'),
        ('5. Перелік графічного матеріалу:\n'
         '   1. Загальна архітектура системи Inspectra\n'
         '   2. Діаграма варіантів використання\n'
         '   3. ER-діаграма бази даних\n'
         '   4. Конвеєр підготовки корпусу та навчання моделей\n'
         '   5. Блок-схема алгоритму сервісу машинного навчання\n'
         '   6. Проєктна діаграма класів серверної частини\n'
         '   7–8. Діаграми послідовності (надсилання відповідей; перегляд результатів)\n'
         '   9–15. Скриншоти інтерфейсу системи Inspectra'),
        '6. Консультанти розділів роботи: [ПОТРІБНО ДОДАТИ]',
        '7. Дата видачі завдання: «___» __________ 2025 р.',
    ]
    for item in items:
        p = doc.add_paragraph()
        r = p.add_run(item)
        fmt_run(r, size=12)
        fmt_para(p, fi=0, sb=3, sa=3)
    add_empty(doc)
    p_sign = doc.add_paragraph()
    r_sign = p_sign.add_run('Підпис студента __________ Ткач М. В.\n'
                             'Підпис керівника __________ Шумиляк Л. М.')
    fmt_run(r_sign, size=12)
    fmt_para(p_sign, fi=0, sb=6)


# ═══════════════════════════════════════════════════════════════════════════════
#  ANNOTATION (UA)
# ═══════════════════════════════════════════════════════════════════════════════

def add_annotation(doc):
    doc.add_page_break()
    add_center(doc, 'АНОТАЦІЯ', bold=True, size=14, sb=0, sa=12)
    add_body(doc,
        'Ткач М. В. Розробка методів та програмних засобів виявлення текстів, '
        'створених системами штучного інтелекту, в україномовному середовищі. '
        'Пояснювальна записка до кваліфікаційної роботи бакалавра. \u2014 '
        'Чернівецький національний університет імені Юрія Федьковича. \u2014 '
        'Чернівці, 2025.')
    add_empty(doc)
    add_body(doc,
        'Пояснювальна записка містить [ПОТРІБНО ДОДАТИ] сторінок, '
        '[ПОТРІБНО ДОДАТИ] ілюстрацій, [ПОТРІБНО ДОДАТИ] таблиць '
        'та [ПОТРІБНО ДОДАТИ] додатків.')
    add_empty(doc)
    add_body(doc,
        'У роботі досліджено задачу автоматичного розрізнення текстів, написаних '
        'людиною, від текстів, згенерованих великими мовними моделями. Дослідження '
        'є актуальним в умовах масового поширення інструментів генерації контенту '
        'на основі систем штучного інтелекту \u2014 зокрема GPT та Gemini \u2014 '
        'та зростаючих потреб освітнього й наукового середовища у верифікації '
        'автентичності письмових матеріалів.')
    add_body(doc,
        'Для дослідження зібрано україномовний корпус текстів версії v8, що '
        'налічує 36\u202f526 зразків п\u2019яти класів: людські тексти, тексти, '
        'згенеровані Gemini та GPT, перефразовані Gemini та тексти, стилізовані '
        'під людський стиль. Корпус охоплює 37 тематичних доменів \u2014 від '
        'медичних статей до есе та публіцистики.')
    add_body(doc,
        'Розроблено та порівняно дві категорії моделей: базову (метод TF-IDF у '
        'поєднанні з LinearSVC, LogisticRegression, RandomForest та XGBoost) і '
        'трансформерну (XLM-RoBERTa-base). Найкращий серед базових підхід \u2014 '
        'TF-IDF\u2009+\u2009LinearSVC \u2014 досяг показника F1 до 0,9994. '
        'Трансформерна модель показала F1\u2009=\u20090,9901 у загальній постановці '
        'і вищу стійкість у сценаріях перенесення між генераторами.')
    add_body(doc,
        'На основі отриманих результатів реалізовано вебсистему «Inspectra» з '
        'мікросервісною архітектурою: клієнтська частина (Next.js), серверна '
        'частина (Node.js\u2009/\u2009Prisma) та сервіс машинного навчання '
        '(Python\u2009/\u2009FastAPI). Система надає програмний інтерфейс для '
        'аналізу тексту, відображає результати по фрагментах і фіксує динаміку '
        'введення тексту як самостійний поведінковий сигнал.')
    add_empty(doc)
    add_body(doc,
        '\u041a\u041b\u042e\u0427\u041e\u0412\u0406 \u0421\u041b\u041e\u0412\u0410: '
        'виявлення текстів систем штучного інтелекту, великі мовні моделі, TF-IDF, '
        'LinearSVC, XLM-RoBERTa, трансформери, класифікація тексту, '
        'україномовний корпус.',
        bold=True)


# ═══════════════════════════════════════════════════════════════════════════════
#  ABSTRACT (EN)
# ═══════════════════════════════════════════════════════════════════════════════

def add_abstract(doc):
    doc.add_page_break()
    add_center(doc, 'ABSTRACT', bold=True, size=14, sb=0, sa=12)
    add_body(doc,
        'Tkach M. V. Development of Methods and Software Tools for Detection of '
        'AI-Generated Texts in the Ukrainian-Language Environment. '
        'Explanatory note for the Bachelor\'s qualification work. \u2014 '
        'Yuriy Fedkovych Chernivtsi National University. \u2014 Chernivtsi, 2025.')
    add_empty(doc)
    add_body(doc,
        'This work investigates the problem of automatically distinguishing '
        'human-written texts from those generated by large language models. '
        'The research addresses the growing challenge of AI-generated content '
        'in educational and scientific environments, with particular focus on '
        'the Ukrainian language, which remains underrepresented in existing '
        'detection research.')
    add_body(doc,
        'A Ukrainian-language corpus (version v8) was compiled, comprising '
        '36,526 samples across five classes: human-written, Gemini-generated, '
        'GPT-generated, Gemini-paraphrased, and Gemini-humanized texts, spanning '
        '37 thematic domains including medical articles, news, essays, and journalism.')
    add_body(doc,
        'Two model categories were developed and evaluated: a baseline category '
        'using TF-IDF combined with four classifiers (LinearSVC, LogisticRegression, '
        'RandomForest, XGBoost), and a transformer-based XLM-RoBERTa-base model. '
        'LinearSVC achieved the highest baseline performance (F1 up to 0.9994), '
        'while XLM-RoBERTa reached F1\u2009=\u20090.9901 on the main task and '
        'demonstrated superior robustness in cross-generator transfer scenarios.')
    add_body(doc,
        'Based on these findings, the Inspectra web system was implemented using '
        'a microservices architecture: a Next.js client, a Node.js/Prisma server, '
        'and a Python/FastAPI ML service. The system provides a REST API for text '
        'analysis, displays per-chunk detection results, and records typing dynamics '
        'as an independent behavioral signal.')
    add_empty(doc)
    add_body(doc,
        'KEYWORDS: AI text detection, large language models, TF-IDF, LinearSVC, '
        'XLM-RoBERTa, transformers, text classification, Ukrainian language corpus.',
        bold=True)


# ═══════════════════════════════════════════════════════════════════════════════
#  TABLE OF CONTENTS
# ═══════════════════════════════════════════════════════════════════════════════

def add_toc_page(doc):
    doc.add_page_break()
    add_center(doc, 'ЗМІСТ', bold=True, size=14, sb=0, sa=12)
    add_toc_field(doc)


# ═══════════════════════════════════════════════════════════════════════════════
#  ABBREVIATIONS
# ═══════════════════════════════════════════════════════════════════════════════

def add_abbreviations(doc):
    doc.add_page_break()
    add_unnumbered_chapter(doc,
        'ПЕРЕЛІК УМОВНИХ ПОЗНАЧЕНЬ, СИМВОЛІВ, СКОРОЧЕНЬ І ТЕРМІНІВ',
        toc_style='Heading 1')
    abbrevs = [
        ('API', 'Application Programming Interface \u2014 прикладний програмний інтерфейс.'),
        ('БД', 'база даних.'),
        ('F1', 'гармонічне середнє між точністю (precision) і повнотою (recall); основна метрика якості у даній роботі.'),
        ('GPT', 'Generative Pre-trained Transformer \u2014 велика мовна модель компанії OpenAI.'),
        ('JWT', 'JSON Web Token \u2014 стандарт безпечної передачі авторизаційних даних між сторонами.'),
        ('LLM', 'Large Language Model \u2014 велика мовна модель.'),
        ('LogReg', 'LogisticRegression \u2014 логістична регресія.'),
        ('ML', 'Machine Learning \u2014 машинне навчання.'),
        ('NLP', 'Natural Language Processing \u2014 обробка природної мови.'),
        ('REST', 'Representational State Transfer \u2014 архітектурний стиль побудови програмних інтерфейсів.'),
        ('ROC-AUC', 'площа під ROC-кривою; метрика якості ранжування.'),
        ('SVC', 'Support Vector Classifier \u2014 класифікатор методом опорних векторів.'),
        ('TF-IDF', 'Term Frequency \u2013 Inverse Document Frequency \u2014 статистична міра важливості слова у документі відносно корпусу.'),
        ('XGBoost', 'eXtreme Gradient Boosting \u2014 алгоритм градієнтного бустингу.'),
        ('XLM-RoBERTa', 'багатомовна трансформерна модель на основі архітектури RoBERTa.'),
        ('Gemini', 'велика мовна модель компанії Google DeepMind.'),
        ('ШІ', 'штучний інтелект.'),
        ('Домен', 'тематична категорія текстів у корпусі (наприклад: медичні статті, новини, есе).'),
        ('Корпус', 'структурований набір текстових даних, зібраних та розмічених для навчання або оцінювання моделей.'),
        ('Відкладена тестова підмножина', 'частина корпусу, що не бере участі в навчанні і зберігається виключно для підсумкового оцінювання.'),
        ('Олюднений текст', 'текст, згенерований системою ШІ з інструкцією наблизити стиль до природного людського письма.'),
        ('Перенесення між генераторами', 'сценарій, у якому класифікатор навчається на текстах одного генератора, а тестується на текстах іншого.'),
    ]
    for abbr, defn in abbrevs:
        p = doc.add_paragraph()
        r1 = p.add_run(abbr)
        fmt_run(r1, bold=True)
        r2 = p.add_run(f' \u2014 {defn}')
        fmt_run(r2)
        fmt_para(p, fi=0, sb=2, sa=2)


# ═══════════════════════════════════════════════════════════════════════════════
#  INTRODUCTION
# ═══════════════════════════════════════════════════════════════════════════════

def add_introduction(doc):
    add_unnumbered_chapter(doc, 'ВСТУП', toc_style='Heading 1')
    paras = [
        ('Масштабне поширення великих мовних моделей (LLM) \u2014 зокрема GPT від OpenAI і '
         'Gemini від Google \u2014 суттєво змінило характер цифрового контенту. Системи, '
         'здатні генерувати граматично коректні, стилістично переконливі та тематично '
         'релевантні тексти, стали доступними широкому загалу, що породжує нові виклики для '
         'верифікації автентичності письмових матеріалів в академічному середовищі, '
         'журналістиці та видавничій справі. Питання про те, чи написаний текст людиною або '
         'створений алгоритмом, перестало бути суто теоретичним: воно набуло практичного '
         'виміру в умовах, коли інструменти на основі систем штучного інтелекту (ШІ) активно '
         'використовуються для підготовки навчальних робіт, наукових статей і ділових документів.'),
        ('Існуючі комерційні засоби виявлення ШІ-згенерованих текстів \u2014 GPTZero, '
         'Originality.ai, Turnitin \u2014 зорієнтовані переважно на англомовний контент і не '
         'мають задокументованих результатів для слаборесурсних мов, зокрема для української. '
         'Наукова спільнота також зосереджена переважно на англомовних корпусах, тоді як '
         'україномовні тексти залишаються практично не дослідженими з позицій автоматичного '
         'виявлення ШІ-генерації. Це визначає актуальність і наукову новизну пропонованого дослідження.'),
        ('Додаткову складність становлять не лише класично згенеровані тексти, а й більш '
         'приховані форми залучення ШІ: перефразовані тексти та так звані «олюднені» тексти, '
         'де сама система отримує інструкцію імітувати людський стиль. Все це потребує '
         'системного вивчення меж можливостей автоматичних класифікаторів при зміні генератора '
         'чи тематичного домену.'),
        ('Окремою особливістю задачі є цифрове оцінювання \u2014 онлайн-тести та перевірочні '
         'роботи з відкритими відповідями. На відміну від аналізу вже опублікованих текстів, '
         'тут доступний додатковий сигнал: динаміка введення тексту. Людина, яка самостійно '
         'набирає відповідь, поводиться характерним чином \u2014 вводить символи послідовно, '
         'виправляє помилки, робить паузи. Текст, скопійований із зовнішнього джерела, '
         'з\u2019являється одним стрибком. Жодна з наявних тестових платформ не поєднує '
         'лінгвістичний аналіз із реєстрацією такої поведінки в рамках єдиної системи.'),
    ]
    for text in paras:
        add_body(doc, text)
    add_empty(doc)

    kv = [
        ('Актуальність теми', 'зумовлена відсутністю відкритих, верифікованих засобів виявлення '
         'ШІ-згенерованих текстів для україномовного освітнього середовища та відсутністю '
         'інтегрованих рішень, що поєднують тестову платформу з автоматичним аналізом відповідей.'),
        ('Об\u2019єктом дослідження', 'є процес автоматичної класифікації текстів за ознакою їхнього '
         'походження \u2014 написаних людиною або створених системою штучного інтелекту.'),
        ('Предметом дослідження', 'є методи та алгоритми машинного навчання для виявлення '
         'ШІ-згенерованих україномовних текстів, а також програмна система їх практичного застосування.'),
        ('Метою роботи', 'є розробка та дослідження системи автоматичного виявлення '
         'ШІ-згенерованих україномовних текстів, оцінювання меж її узагальнюваності між різними '
         'генераторами і тематичними доменами, а також реалізація готового до розгортання вебзастосунку.'),
    ]
    for label, text in kv:
        p = doc.add_paragraph()
        r1 = p.add_run(label + ' ')
        fmt_run(r1, bold=True)
        r2 = p.add_run(text)
        fmt_run(r2)
        fmt_para(p, fi=1.25)

    add_empty(doc)
    add_body(doc, 'Відповідно до мети сформульовано такі завдання роботи:', bold=True)
    tasks = [
        'зібрати та підготувати україномовний корпус текстів п\u2019яти класів '
        'із забезпеченням відсутності витоку між навчальною і тестовою вибірками '
        'на рівні текстового джерела;',
        'розробити базові класифікатори на основі методу TF-IDF і порівняти їх '
        'якість у трьох бінарних постановках задачі;',
        'навчити трансформерну модель XLM-RoBERTa і оцінити її якість у задачі '
        '«людина проти всіх ШІ»;',
        'провести експерименти на узагальнюваність: перенесення між генераторами, '
        'доменний холдаут та перевірку стійкості до перефразування;',
        'спроєктувати і реалізувати вебсистему з мікросервісною архітектурою, що '
        'надає програмний інтерфейс для аналізу тексту в режимі реального часу.',
    ]
    for i, t in enumerate(tasks, 1):
        p = doc.add_paragraph()
        r = p.add_run(f'{i}.\u2003{t}')
        fmt_run(r)
        fmt_para(p, fi=1.25)

    add_empty(doc)
    methods_kv = [
        ('Методи дослідження:', 'методи статистичного машинного навчання (лінійний метод опорних '
         'векторів, логістична регресія, ансамблеві методи), трансформерна архітектура '
         '(дотренування XLM-RoBERTa), метод TF-IDF для векторизації тексту, груповий '
         'стратифікований поділ вибірки.'),
        ('Практичне значення', 'дослідження полягає в тому, що розроблена система «Inspectra» '
         'є функціонально завершеним застосунком: вона надає програмний інтерфейс для аналізу '
         'текстів, відображає деталізовані результати по фрагментах, дозволяє реєструватись та '
         'зберігати журнал перевірок. Результати дослідження та встановлені межі узагальнюваності '
         'можуть слугувати вихідною точкою для подальших україномовних досліджень у галузі '
         'виявлення ШІ-контенту.'),
    ]
    for label, text in methods_kv:
        p = doc.add_paragraph()
        r1 = p.add_run(label + ' ')
        fmt_run(r1, bold=True)
        r2 = p.add_run(text)
        fmt_run(r2)
        fmt_para(p, fi=1.25)

    add_body(doc,
        'Логіка дослідження зумовила структуру роботи: вступ, три розділи, загальні висновки, '
        'список використаних джерел із [ПОТРІБНО ДОДАТИ] найменувань та [ПОТРІБНО ДОДАТИ] додатків. '
        'Загальний обсяг [ПОТРІБНО ДОДАТИ] сторінок.')


# ═══════════════════════════════════════════════════════════════════════════════
#  CHAPTER 1
# ═══════════════════════════════════════════════════════════════════════════════

def add_chapter1(doc):
    add_chapter(doc, '1', 'Аналіз предметної області та постановка задачі')

    # 1.1
    add_section(doc, '1.1.', 'Проблема використання систем штучного інтелекту в цифровому оцінюванні')
    add_body(doc,
        'Поширення великих мовних моделей у 2022\u20132023 роках змінило підходи до '
        'створення письмових матеріалів. Інструменти на кшталт ChatGPT від OpenAI та Gemini '
        'від Google DeepMind дозволяють отримати граматично бездоганну і тематично слушну '
        'відповідь за лічені секунди. За даними OpenAI, станом на початок 2024 року щомісячна '
        'аудиторія ChatGPT перевищила 100 мільйонів активних користувачів [1]. Відповідно до '
        'досліджень у галузі освітніх технологій, понад 50% студентів принаймні одного разу '
        'використовували генеративний ШІ при підготовці академічних робіт [2].')
    add_body(doc,
        'Цей контекст безпосередньо стосується цифрового оцінювання \u2014 онлайн-тестів, '
        'контрольних робіт та перевірочних завдань з відкритими відповідями, де студент вводить '
        'текст у вебформі. На відміну від традиційних паперових іспитів, у цифровому середовищі '
        'немає жодного технічного обмеження для використання зовнішніх інструментів: студент може '
        'отримати відповідь від системи ШІ і вставити її в поле введення без будь-яких видимих слідів.')
    add_body(doc,
        'Задача розрізнення ШІ-згенерованих та людських текстів є нетривіальною. Сучасні мовні '
        'моделі генерують тексти, що логічно структуровані і відповідають граматичним нормам. '
        'Водночас на рівні статистичних закономірностей між людським і машинним текстом існують '
        'характерні відмінності: ШІ-тексти демонструють більш однорідний ритм речень і підвищену '
        'лексичну рівномірність порівняно з людськими [3].')
    add_body(doc,
        'Проблема набуває особливої гостроти в контексті україномовного освітнього середовища. '
        'Наявні комерційні засоби виявлення зорієнтовані на англомовний контент і не мають '
        'задокументованих результатів для слаборесурсних мов. Водночас сучасні мовні моделі '
        'вже генерують цілком переконливі україномовні тексти, що означає: проблема є реальною '
        'незалежно від наявності відповідних інструментів виявлення.')
    add_body(doc,
        'Окрім прямої генерації тексту існують складніші стратегії обходу систем перевірки. '
        'Перефразування \u2014 коли студент генерує відповідь і переформулює її зі збереженням '
        'змісту. Олюднення \u2014 цілеспрямована модифікація тексту для наближення стилю до '
        'природного людського письма. Обидві стратегії прибирають найбільш помітні статистичні '
        'ознаки ШІ-генерації і суттєво ускладнюють виявлення.')
    add_body(doc,
        'Важлива особливість цифрового оцінювання полягає в тому, що сам процес написання '
        'відповіді несе додаткову інформацію. Людина, яка самостійно набирає відповідь, вводить '
        'символи послідовно, зупиняється, виправляє помилки. Відповідь, скопійована із зовнішнього '
        'джерела, з\u2019являється в полі введення одним стрибком без жодних проміжних станів. '
        'Реєстрація динаміки введення тексту \u2014 фіксація подій набирання, вставки і видалення '
        'з відповідними мітками часу \u2014 є самостійним поведінковим сигналом [4].')
    add_body(doc,
        'Таким чином, задача виявлення ШІ-відповідей у цифровому оцінюванні охоплює два класи '
        'сигналів: лінгвістичні (статистичні властивості тексту) і поведінкові (динаміка '
        'введення). Жодне з існуючих рішень не інтегрує обидва типи в рамках повноцінної '
        'тестової платформи для викладача.')

    # 1.2
    add_section(doc, '1.2.', 'Огляд методів виявлення текстів, згенерованих системами штучного інтелекту')
    add_body(doc,
        'Задачу автоматичного виявлення ШІ-тексту досліджує значна кількість наукових робіт. '
        'Методи можна поділити на чотири основні класи: статистичні, на основі водяних знаків, '
        'класифікаційні та zero-shot.')
    add_subsection(doc, '1.2.1.', 'Статистичні методи')
    add_body(doc,
        'Статистичні методи ґрунтуються на припущенні, що ШІ-тексти мають нижчу перплексію '
        'відносно мовної моделі, ніж людські, \u2014 тобто є більш «очікуваними». '
        'Перплексія вимірює середню невизначеність моделі при передбаченні наступного токена.')
    add_body(doc,
        'Gehrmann та ін. (2019) запропонували інструмент GLTR [5], що візуалізує розподіл '
        'токенів за рангом ймовірності. На схожих принципах засновано метод DetectLLM [6]. '
        'GPTZero використовує поєднання перплексії і варіативності довжин речень як основу '
        'своєї методики. Слабкість статистичних методів \u2014 залежність від конкретної '
        'мовної моделі-детектора та практична непридатність для морфологічно складних мов.')
    add_subsection(doc, '1.2.2.', 'Методи водяних знаків')
    add_body(doc,
        'Kirchenbauer та ін. (2023) запропонували метод «зеленого списку» [7]: під час '
        'генерації простір токенів ділиться на дві підмножини, і модель із водяним знаком '
        'надає перевагу «зеленим» токенам. Метод забезпечує теоретично гарантовану '
        'виявлюваність, але вимагає контролю над генератором і є непридатним як post-hoc '
        'рішення. Водяні знаки руйнуються навіть при помірному перефразуванні.')
    add_subsection(doc, '1.2.3.', 'Класифікаційні методи')
    add_body(doc,
        'Класифікаційні методи навчають окрему модель розрізняти людські й ШІ-тексти на '
        'розміченому корпусі. Це найбільш широко досліджена і практично застосовна категорія.')
    add_body(doc,
        'Метод TF-IDF у поєднанні з лінійними класифікаторами є базовим підходом. '
        'Тексти перетворюються у розріджені вектори TF-IDF, після чого застосовується '
        'класифікатор \u2014 зазвичай метод опорних векторів або логістична регресія. '
        'Попри відносну простоту, цей підхід дає стабільно високу якість на замкнених '
        'корпусах [8]. Статистична міра TF-IDF для терму t, документа d та корпусу D '
        'описується формулою (1.1):')

    # Formula
    p_f = doc.add_paragraph()
    r_f = p_f.add_run('TF-IDF(t, d, D) = TF(t, d) \u00d7 log(|D| / |{d \u2208 D : t \u2208 d}|)  \u2003\u2003\u2003(1.1)')
    fmt_run(r_f, size=13)
    fmt_para(p_f, align=WD_ALIGN_PARAGRAPH.CENTER, fi=0, sb=6, sa=6)

    add_body(doc,
        'де перший множник відображає частоту терму у документі, другий \u2014 обернену '
        'частоту документа: міру рідкості терму у корпусі.')
    add_body(doc,
        'Дотренування трансформерних моделей є потужнішим підходом. Попередньо навчена '
        'модель (BERT, RoBERTa або XLM-RoBERTa) дотреновується на задачі бінарної '
        'класифікації. Ippolito та ін. (2020) показали, що такий підхід суттєво перевершує '
        'статистичні методи [9]. Для україномовного контексту особливо перспективна модель '
        'XLM-RoBERTa [10] \u2014 навчена на 100 мовах, вона переносить лінгвістичні ознаки '
        'між мовами через спільний лексичний простір.')
    add_body(doc,
        'Ансамблеві методи (RandomForest, XGBoost) застосовуються разом із TF-IDF або '
        'стилометричними ознаками. Їх перевага \u2014 інтерпретованість важливості ознак, '
        'недолік \u2014 нижча якість порівняно з лінійними класифікаторами на розріджених '
        'текстових матрицях.')
    add_subsection(doc, '1.2.4.', 'Zero-shot методи та поведінковий аналіз')
    add_body(doc,
        'Mitchell та ін. (2023) запропонували метод DetectGPT [11], заснований на гіпотезі '
        'про те, що ШІ-тексти перебувають у локальних максимумах логарифму ймовірності '
        'цільової моделі. Метод не потребує навчальних даних, але є обчислювально затратним '
        'і погано переноситься на мови, відмінні від англійської.')
    add_body(doc,
        'Окремий клас сигналів \u2014 поведінкові характеристики процесу введення. Аналіз '
        'динаміки натискань клавіш вивчається у контексті верифікації авторства з 1990-х [12]. '
        'У задачі виявлення ШІ-відповідей ключовим є не лише кінцевий текст, але й те, як він '
        'з\u2019явився: набирався поступово чи вставлений одним блоком. Дослідження показали, '
        'що частка вставленого тексту є значущим сигналом при перевірці академічних робіт [4].')
    add_body(doc,
        'Порівняльну характеристику розглянутих класів методів наведено у табл.\u00a01.1.')

    add_simple_table(doc,
        ['Клас методів', 'Потребує навчання', 'Доступ до генератора', 'Якість (англ.)', 'Багатомовність'],
        [
            ['Статистичні', 'Ні', 'Частково', 'Середня', 'Низька'],
            ['Водяні знаки', 'Ні', 'Так', 'Висока', 'Висока'],
            ['TF-IDF + класиф.', 'Так', 'Ні', 'Висока', 'Середня'],
            ['Дотрен. трансформер', 'Так', 'Ні', 'Дуже висока', 'Висока'],
            ['Zero-shot', 'Ні', 'Частково', 'Середня', 'Низька'],
            ['Поведінковий аналіз', 'Ні', 'Ні', 'Доповн.', 'Повна'],
        ],
        caption='Таблиця 1.1 \u2013 Порівняння класів методів виявлення ШІ-згенерованих текстів'
    )
    add_body(doc,
        'З таблиці 1.1 видно, що для задач даної роботи найбільш придатними є класифікаційні '
        'методи: вони не потребують доступу до генератора, мають задокументовану ефективність '
        'для різних мов і дозволяють контрольовано досліджувати узагальнюваність.')

    # 1.3
    add_section(doc, '1.3.', 'Аналіз існуючих програмних засобів виявлення')
    add_body(doc,
        'Наявні рішення у сфері виявлення ШІ-тексту можна поділити на дві категорії: '
        'автономні детектори та тестові платформи. Жодна з них не охоплює обидві функції '
        'одночасно \u2014 саме це визначає практичну нішу системи Inspectra.')
    add_body(doc,
        'GPTZero \u2014 один із перших публічних детекторів, розроблений Едвардом Тяном '
        'у 2023 році [13]. Система спирається на показники перплексії та варіативності '
        'довжин речень. Надає числову оцінку «ймовірності ШІ», виділяє підозрілі фрагменти. '
        'Орієнтований переважно на англійську мову; не є тестовою платформою; відсутній '
        'поведінковий аналіз.')
    add_body(doc,
        'Originality.ai \u2014 комерційна платформа, що поєднує виявлення ШІ з перевіркою '
        'на плагіат [14]. Заявляє точність 94\u201399% на англомовних матеріалах. Закрита '
        'методологія; відсутня підтримка для слаборесурсних мов; суто автономний детектор.')
    add_body(doc,
        'Copyleaks AI Content Detector \u2014 розширення антиплагіатної платформи з підтримкою '
        'понад 30 мов [15]. Надає програмний інтерфейс та інтеграцію з MS Word. Відсутність '
        'відкритих результатів для мов нелатинської писемності; не є тестовою платформою.')
    add_body(doc,
        'Turnitin \u2014 найпоширеніша у закладах вищої освіти платформа, що у 2023 році '
        'додала модуль виявлення ШІ [16]. Задокументовані хибнопозитивні результати на '
        'роботах студентів-іноземців [17]; закрита методологія; погано підходить для '
        'україномовного контенту.')
    add_body(doc,
        'Google Forms, Microsoft Forms, Moodle Quiz \u2014 найпоширеніші платформи для '
        'онлайн-тестування. Усі підтримують різні типи запитань і збір відповідей, але '
        'жодна не реалізує аналізу відповідей на ознаки ШІ-генерації.')
    add_body(doc,
        'Порівняльну характеристику існуючих рішень наведено у табл.\u00a01.2.')

    add_simple_table(doc,
        ['Критерій', 'GPTZero', 'Originality', 'Turnitin', 'Google Forms', 'Inspectra'],
        [
            ['Підтримка укр. мови', 'Часткова', 'Ні', 'Ні', 'Ні', 'Так'],
            ['Відкрита методологія', 'Часткова', 'Ні', 'Ні', '\u2014', 'Так'],
            ['Автом. ШІ-детекція', 'Так', 'Так', 'Так', 'Ні', 'Так'],
            ['Поведінковий аналіз', 'Ні', 'Ні', 'Ні', 'Ні', 'Так'],
            ['Тестова платформа', 'Ні', 'Ні', 'Частково', 'Так', 'Так'],
            ['Ручна перевірка з балами', 'Ні', 'Ні', 'Так', 'Так', 'Так'],
            ['Задокументовані метрики', 'Обмежені', 'Обмежені', 'Обмежені', '\u2014', 'Детальні'],
        ],
        caption='Таблиця 1.2 \u2013 Порівняльна характеристика існуючих програмних рішень'
    )
    add_body(doc,
        'Аналіз таблиці 1.2 виявляє чіткий розрив: автономні детектори не є тестовими '
        'платформами і не фіксують динаміку введення. Тестові платформи не аналізують '
        'відповіді на ознаки ШІ-генерації. Жоден інструмент не забезпечує задокументованої '
        'якості для україномовного контенту. Система Inspectra покликана закрити цей розрив.')

    # 1.4
    add_section(doc, '1.4.', 'Постановка задачі')
    add_body(doc,
        'На основі проведеного аналізу сформульовано конкретну задачу для власного '
        'дослідження та розробки.')
    add_body(doc,
        'Предметне середовище. Система призначена для використання в контексті цифрового '
        'оцінювання: викладач створює тест з відкритими питаннями, студенти відповідають '
        'через вебінтерфейс, а система автоматично аналізує введені тексти.', bold=False)

    subtasks = [
        ('Задача класифікації.', 'Необхідно розробити класифікатор, здатний відрізнити текст, '
         'написаний людиною, від тексту, згенерованого системою ШІ. Задача розглядається у '
         'декількох постановках: «людина проти Gemini», «людина проти GPT», «людина проти '
         'перефразованого тексту» та загальна постановка «людина проти всіх ШІ».'),
        ('Корпус даних.', 'Необхідно зібрати та підготувати україномовний корпус текстів '
         'п\u2019яти класів, забезпечивши відсутність витоку між навчальною і тестовою '
         'вибірками на рівні текстового джерела. Корпус повинен охоплювати щонайменше кілька '
         'тематичних доменів для оцінювання доменної узагальнюваності.'),
        ('Моделі.', 'Необхідно реалізувати та порівняти два підходи: базовий '
         '(TF-IDF\u2009+\u2009лінійний класифікатор) і трансформерний '
         '(дотренування XLM-RoBERTa). Обидва підходи поєднуються в ансамбль.'),
        ('Оцінювання узагальнюваності.', 'Необхідно систематично дослідити поведінку '
         'класифікатора поза межами навчального розподілу: при зміні генератора, при виключенні '
         'доменів та на «олюднених» текстах.'),
        ('Програмна система.', 'На основі розроблених моделей необхідно спроєктувати та '
         'реалізувати вебсистему «Inspectra» з реєстрацією та авторизацією викладача, '
         'створенням і публікацією тестів, автоматичним аналізом відкритих відповідей, '
         'відображенням результатів у розрізі фрагментів, ручною перевіркою з виставленням '
         'балів та автономним детектором без реєстрації.'),
    ]
    for label, text in subtasks:
        p = doc.add_paragraph()
        r1 = p.add_run(label + ' ')
        fmt_run(r1, bold=True)
        r2 = p.add_run(text)
        fmt_run(r2)
        fmt_para(p, fi=1.25)

    add_body(doc,
        'Система надає допоміжну оцінку, а не юридичний вирок. Результат аналізу є '
        'статистичною характеристикою тексту і має розглядатись як один із сигналів '
        'поряд із суб\u2019єктивним оцінюванням викладача. Поведінковий сигнал динаміки '
        'введення не є входом до моделі машинного навчання \u2014 він відображається окремо.')

    # Conclusions 1
    add_conclusions_heading(doc, 'Висновки до розділу 1')
    concls = [
        ('Масове поширення великих мовних моделей створило реальну проблему академічної '
         'доброчесності в цифровому оцінюванні. Студенти можуть вставляти ШІ-згенеровані '
         'відповіді у вебформи тестів, і жодна з наявних тестових платформ не забезпечує '
         'автоматичного виявлення такої практики.'),
        ('Найбільш практично придатними для виявлення ШІ-тексту є класифікаційні методи \u2014 '
         'TF-IDF у поєднанні з LinearSVC і дотренування XLM-RoBERTa. Статистичні та zero-shot '
         'методи поступаються якістю при зміні генератора або мови. Для україномовного корпусу '
         'XLM-RoBERTa є природним вибором завдяки багатомовному попередньому навчанню.'),
        ('Поведінковий аналіз (динаміка введення: набирання, вставка, видалення) є '
         'доповнювальним класом сигналів, що підвищує довіру до рішення системи без '
         'необхідності збирати додаткові навчальні дані.'),
        ('Ринок існуючих рішень чітко розділений на автономні детектори і тестові платформи. '
         'Жодне рішення не поєднує обидва типи функціональності та не забезпечує '
         'задокументованої якості для україномовного контенту. Це визначає нішу і практичне '
         'значення системи Inspectra.'),
        ('Відсутність відкритих бенчмарків для україномовних навчальних текстів обумовлює '
         'наукову новизну дослідження \u2014 зокрема систематичне вивчення меж '
         'узагальнюваності класифікатора між генераторами і тематичними доменами.'),
    ]
    for i, c in enumerate(concls, 1):
        p = doc.add_paragraph()
        r = p.add_run(f'{i}.\u2003{c}')
        fmt_run(r)
        fmt_para(p, fi=1.25)


print("Part 1 written.")
