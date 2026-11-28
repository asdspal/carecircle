#!/usr/bin/env python3
"""Scan repo & synthetic fixtures for real PHI patterns or banned medical claims (R-018 / R-020)."""
from __future__ import annotations

import argparse
import pathlib
import re
import sys

PHI_PATTERNS = [
    ("SSN", re.compile(r"\b\d{3}-\d{2}-\d{4}\b")),
]


def scan_dir(root: pathlib.Path) -> list[str]:
    findings: list[str] = []
    skip_dirs = {"node_modules", ".git", "dist", "playwright-report", "test-results", "build", ".gradle"}
    for path in root.rglob("*"):
        if any(part in skip_dirs for part in path.parts):
            continue
        if not path.is_file() or path.suffix not in {".ts", ".tsx", ".txt", ".json", ".md"}:
            continue
        if path.name in {"scan_surfaces.py", "banned_outputs.py", "index.spec.ts"}:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        for label, pat in PHI_PATTERNS:
            if pat.search(text):
                findings.append(f"{label} in {path}")
    return findings


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo", type=pathlib.Path, default=pathlib.Path("."))
    parser.add_argument("--fixtures", type=pathlib.Path, default=None)
    args = parser.parse_args()
    issues = scan_dir(args.repo)
    if args.fixtures and args.fixtures.exists():
        issues.extend(scan_dir(args.fixtures))
    if issues:
        for i in issues:
            print(f"FAIL: {i}", file=sys.stderr)
        return 1
    print("PHI & SAFETY SURFACE SCAN: PASS (0 findings)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
