#!/usr/bin/env python3
"""
Main build script — imports parts, assembles and saves the final DOCX.
Run: python3 build_docx.py
"""

import sys, os
sys.path.insert(0, '/Users/maksymtkach/Documents/Projects/ai-detection-paper/research/paper')

# ── Import part 1 ──────────────────────────────────────────────────────────────
import importlib.util

def load(fname):
    spec = importlib.util.spec_from_file_location(
        fname.replace('.py',''),
        os.path.join('/Users/maksymtkach/Documents/Projects/ai-detection-paper/research/paper', fname))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

p1 = load('generate_docx.py')
p2 = load('generate_docx_ch2.py')

OUT = '/Users/maksymtkach/Documents/Projects/ai-detection-paper/research/paper/Tkach_Inspectra_explanatory_note_FINAL.docx'


def main():
    print("Setting up document...")
    doc = p1.setup_doc()

    print("Adding page numbers header...")
    p1.add_page_numbers(doc)

    print("Title page...")
    p1.add_title_page(doc)

    print("Assignment sheet...")
    p1.add_assignment_sheet(doc)

    print("Annotation UA...")
    p1.add_annotation(doc)

    print("Abstract EN...")
    p1.add_abstract(doc)

    print("Table of contents...")
    p1.add_toc_page(doc)

    print("Abbreviations...")
    p1.add_abbreviations(doc)

    print("Introduction...")
    p1.add_introduction(doc)

    print("Chapter 1...")
    p1.add_chapter1(doc)

    print("Chapter 2...")
    p2.add_chapter2(doc)

    print("Chapter 3...")
    p2.add_chapter3(doc)

    print("General conclusions...")
    p2.add_general_conclusions(doc)

    print("References...")
    p2.add_references(doc)

    print("Appendices...")
    p2.add_appendices(doc)

    print(f"Saving to {OUT} ...")
    doc.save(OUT)
    print("Done!")


if __name__ == '__main__':
    main()
