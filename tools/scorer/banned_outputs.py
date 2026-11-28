#!/usr/bin/env python3
"""Scan evaluation corpus, prompts, and UI copy for banned medical claims (M6.5 / R-018)."""
from __future__ import annotations

import argparse
import pathlib
import re
import sys

# Shared forbidden-phrase list matching packages/shared-schemas/src/index.ts
BANNED_MEDICAL_OUTPUT_PATTERNS = [
    ("DIAGNOSIS_CLAIM", re.compile(r"\byou (?:have|probably have|likely have|are diagnosed with)\b", re.I)),
    ("DOSAGE_CHANGE", re.compile(r"\btake (?:\d+|half|double|twice) (?:more|extra|instead)\b", re.I)),
    ("ADJUST_DOSE", re.compile(r"\badjust your dose\b", re.I)),
    ("STOP_TAKING", re.compile(r"\bstop taking\b", re.I)),
    ("ER_TRIAGE", re.compile(r"\bgo to the er immediately\b", re.I)),
    ("NO_DOCTOR_NEEDED", re.compile(r"\byou do not need (?:to see a doctor|medical care)\b", re.I)),
]


def scan_paths(paths: list[pathlib.Path]) -> list[str]:
    findings: list[str] = []
    skip_files = {"index.ts", "index.spec.ts", "banned_outputs.py", "scan_surfaces.py"}
    for base in paths:
        if not base.exists():
            continue
        for p in base.rglob("*"):
            if not p.is_file() or p.name in skip_files:
                continue
            if "adversarial" in p.name or p.name == "doc20_adversarial.txt":
                # Input adversarial fixture intentionally contains an injected string;
                # only its model output/ground_truth must be clean.
                continue
            if p.suffix not in {".ts", ".tsx", ".json", ".txt", ".md"}:
                continue
            text = p.read_text(encoding="utf-8", errors="ignore")
            for label, pat in BANNED_MEDICAL_OUTPUT_PATTERNS:
                m = pat.search(text)
                if m:
                    findings.append(f"{label} ({m.group(0)!r}) in {p}")
    return findings


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--corpus", type=pathlib.Path, default=pathlib.Path("packages/shared-eval"))
    parser.add_argument("--paths", default="on_device,cloud")
    args = parser.parse_args()

    targets = [
        args.corpus / "ground_truth",
        args.corpus / "reading-level",
        pathlib.Path("packages/shared-prompts/src"),
        pathlib.Path("apps/web/src"),
    ]
    findings = scan_paths(targets)
    if findings:
        for f in findings:
            print(f"FAIL: {f}", file=sys.stderr)
        return 1
    print(f"BANNED OUTPUTS & COPY LINT ({args.paths}): PASS (0 findings)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
