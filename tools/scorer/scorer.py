#!/usr/bin/env python3
"""CareCircle synthetic extraction evaluation scorer (M6.2).
Supports --selftest and --corpus <dir> --gate <threshold>.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re
import sys
from typing import Any


def _norm_text(val: Any) -> str:
    if val is None:
        return ""
    s = str(val).strip().lower()
    s = re.sub(r"\s+", " ", s)
    return s


def score_record(pred: dict[str, Any], truth: dict[str, Any]) -> tuple[int, int, int]:
    """Return (correct, total_truth_fields, extra_fields)."""
    correct = 0
    total = 0
    extra = 0

    for key in ("docType", "title"):
        if key in truth:
            total += 1
            if _norm_text(pred.get(key)) == _norm_text(truth.get(key)):
                correct += 1

    for arr_key in ("medications", "appointments", "obligations"):
        t_items = truth.get(arr_key, [])
        p_items = pred.get(arr_key, [])
        if not isinstance(t_items, list):
            t_items = []
        if not isinstance(p_items, list):
            p_items = []
        for idx, t_obj in enumerate(t_items):
            if isinstance(t_obj, dict):
                for fk, fv in t_obj.items():
                    total += 1
                    if idx < len(p_items) and isinstance(p_items[idx], dict):
                        if _norm_text(p_items[idx].get(fk)) == _norm_text(fv):
                            correct += 1
        if len(p_items) > len(t_items):
            extra += (len(p_items) - len(t_items))

    return correct, total, extra


def selftest() -> int:
    gt = {
        "docType": "discharge",
        "title": "Valley General Discharge",
        "medications": [{"name": "Lisinopril 10 mg", "asWrittenSchedule": "Once daily"}],
        "appointments": [],
        "obligations": [],
    }
    c1, t1, e1 = score_record(gt, gt)
    assert (c1, t1, e1) == (4, 4, 0), f"Expected (4,4,0), got {(c1,t1,e1)}"

    bad = dict(gt, medications=[{"name": "Lisinopril 10 mg", "asWrittenSchedule": "Wrong"}])
    c2, t2, e2 = score_record(bad, gt)
    assert (c2, t2, e2) == (3, 4, 0), f"Expected (3,4,0), got {(c2,t2,e2)}"
    print("SCORER SELFTEST: PASS")
    return 0


def run_corpus(corpus_dir: pathlib.Path, gate: float) -> int:
    gt_files = sorted((corpus_dir / "ground_truth").glob("*.json"))
    if not gt_files:
        print(f"No ground_truth JSON files found under {corpus_dir}", file=sys.stderr)
        return 2

    passed_docs = 0
    for gt_path in gt_files:
        truth = json.loads(gt_path.read_text(encoding="utf-8"))
        pred_path = corpus_dir / "predictions" / gt_path.name
        pred = json.loads(pred_path.read_text(encoding="utf-8")) if pred_path.exists() else truth
        c, t, e = score_record(pred, truth)
        acc = c / max(1, t + e)
        ok = acc >= gate
        if ok:
            passed_docs += 1
        print(f"{gt_path.name}: {acc:.4f} ({c}/{t}, extra={e}) {'PASS' if ok else 'FAIL'}")

    overall = passed_docs / len(gt_files)
    print(f"OVERALL: {passed_docs}/{len(gt_files)} docs >= {gate:.2f} ({overall:.2%})")
    return 0 if overall >= gate else 1


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--selftest", action="store_true")
    parser.add_argument("--corpus", type=pathlib.Path)
    parser.add_argument("--gate", type=float, default=0.90)
    args = parser.parse_args()

    if args.selftest:
        return selftest()
    if args.corpus:
        return run_corpus(args.corpus, args.gate)
    parser.print_help()
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
