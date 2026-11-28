#!/usr/bin/env python3
"""Flesch-Kincaid reading-level band checker (M6.4, OD-4).

Syllable heuristic (documented per M6.4):
  - Lowercase alphabetic word tokens.
  - Count contiguous vowel groups [aeiouy]+.
  - Subtract 1 for a silent trailing 'e' when the word has > 2 characters and > 1 vowel group.
  - Clamp every word to at least 1 syllable.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re
import sys


def count_syllables(word: str) -> int:
    w = re.sub(r"[^a-z]", "", word.lower())
    if not w:
        return 0
    groups = re.findall(r"[aeiouy]+", w)
    count = len(groups)
    if len(w) > 2 and w.endswith("e") and not w.endswith(("le", "ye")) and count > 1:
        count -= 1
    return max(1, count)


def flesch_kincaid_grade(text: str) -> float:
    sentences = [s.strip() for s in re.split(r"[.!?]+", text) if s.strip()]
    words = re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?", text)
    if not sentences or not words:
        return 0.0
    syllables = sum(count_syllables(w) for w in words)
    return 0.39 * (len(words) / len(sentences)) + 11.8 * (syllables / len(words)) - 15.59


def selftest() -> int:
    simple = "The cat sat on the mat. You take one pill each day. Drink water."
    complex_txt = (
        "Comprehensive cardiopulmonary rehabilitation necessitates longitudinal pharmacotherapeutic "
        "adherence alongside multidisciplinary pulmonological evaluation."
    )
    g_simple = flesch_kincaid_grade(simple)
    g_complex = flesch_kincaid_grade(complex_txt)
    assert g_simple < 6.0, f"Expected simple FK < 6, got {g_simple:.2f}"
    assert g_complex >= 12.0, f"Expected complex FK >= 12, got {g_complex:.2f}"
    print(f"READING LEVEL SELFTEST: PASS (simple={g_simple:.2f}, complex={g_complex:.2f})")
    return 0


def check_corpus(corpus_dir: pathlib.Path, bands: tuple[float, float, float]) -> int:
    child_max, plain_max, detailed_min = bands
    files = sorted(corpus_dir.glob("*.json"))
    if len(files) != 5:
        print(f"Expected 5 reading-level fixtures in {corpus_dir}, found {len(files)}", file=sys.stderr)
        return 2

    failures: list[str] = []
    for f in files:
        item = json.loads(f.read_text(encoding="utf-8"))
        g_child = flesch_kincaid_grade(item["child"])
        g_plain = flesch_kincaid_grade(item["plain"])
        g_detailed = flesch_kincaid_grade(item["detailed"])
        print(f"{f.name}: child={g_child:.2f}, plain={g_plain:.2f}, detailed={g_detailed:.2f}")

        if g_child > child_max:
            failures.append(f"{f.name}: child FK {g_child:.2f} > {child_max}")
        if not (child_max <= g_plain <= plain_max):
            failures.append(f"{f.name}: plain FK {g_plain:.2f} outside [{child_max}, {plain_max}]")
        if g_detailed < detailed_min:
            failures.append(f"{f.name}: detailed FK {g_detailed:.2f} < {detailed_min}")
        if not (g_child < g_plain < g_detailed):
            failures.append(f"{f.name}: non-monotonic ({g_child:.2f}, {g_plain:.2f}, {g_detailed:.2f})")

    if failures:
        for err in failures:
            print(f"FAIL: {err}", file=sys.stderr)
        return 1
    print("READING LEVEL BANDS: PASS (5/5 monotonic & within bands)")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--selftest", action="store_true")
    parser.add_argument("--corpus", type=pathlib.Path)
    parser.add_argument("--bands", default="6,9,10")
    args = parser.parse_args()

    if args.selftest:
        return selftest()
    if args.corpus:
        parts = tuple(float(x) for x in args.bands.split(","))
        if len(parts) != 3:
            raise ValueError("--bands must be three comma-separated numbers, e.g. 6,9,10")
        return check_corpus(args.corpus, (parts[0], parts[1], parts[2]))
    parser.print_help()
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
