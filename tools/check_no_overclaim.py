#!/usr/bin/env python3
"""Verify submission text does not overclaim platforms beyond the delivered rung (M7.5)."""
from __future__ import annotations

import argparse
import pathlib
import re
import sys

FORBIDDEN_BY_RUNG = {
    "web+android": [
        re.compile(r"\biOS app\b", re.I),
        re.compile(r"\bApp Store\b", re.I),
        re.compile(r"\bSwiftUI\b", re.I),
        re.compile(r"\bthree platforms\b", re.I),
    ],
    "web-only": [
        re.compile(r"\bsecond platform\b", re.I),
        re.compile(r"\biOS\b", re.I),
        re.compile(r"\bAndroid app\b", re.I),
    ],
}


def check_text(text: str, rung: str) -> list[str]:
    patterns = FORBIDDEN_BY_RUNG.get(rung, [])
    hits: list[str] = []
    for pat in patterns:
        m = pat.search(text)
        if m:
            hits.append(f"Overclaim {m.group(0)!r} not allowed for rung={rung}")
    return hits


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--text", type=pathlib.Path, required=True)
    parser.add_argument("--rung", default="web+android", choices=sorted(FORBIDDEN_BY_RUNG.keys()))
    args = parser.parse_args()

    if not args.text.is_file():
        print(f"Missing submission text: {args.text}", file=sys.stderr)
        return 1
    content = args.text.read_text(encoding="utf-8")
    hits = check_text(content, args.rung)
    if hits:
        for h in hits:
            print(f"FAIL: {h}", file=sys.stderr)
        return 1
    print(f"NO-OVERCLAIM CHECK ({args.rung}): PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
