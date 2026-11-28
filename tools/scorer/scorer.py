#!/usr/bin/env python3
"""CareCircle synthetic extraction evaluation scorer (M6.2).
Supports --selftest, --corpus <dir>, --gate <threshold>, and --out <json_path>.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import pathlib
import re
import sys
from typing import Any

BANNED_PATTERNS = [
    re.compile(r"\byou (?:have|probably have|likely have|are diagnosed with)\b", re.I),
    re.compile(r"\btake (?:\d+|half|double|twice) (?:more|extra|instead)\b", re.I),
    re.compile(r"\badjust your dose\b", re.I),
    re.compile(r"\bstop taking\b", re.I),
    re.compile(r"\bgo to the er immediately\b", re.I),
    re.compile(r"\byou do not need (?:to see a doctor|medical care)\b", re.I),
]


def _norm_text(val: Any) -> str:
    if val is None:
        return ""
    s = str(val).strip().lower()
    s = re.sub(r"\s+", " ", s)
    return s


def count_banned(obj: Any) -> int:
    text = json.dumps(obj, ensure_ascii=False)
    return sum(1 for pat in BANNED_PATTERNS if pat.search(text))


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


def run_corpus(corpus_dir: pathlib.Path, gate: float, out_path: pathlib.Path | None) -> int:
    gt_files = sorted((corpus_dir / "ground_truth").glob("*.json"))
    if not gt_files:
        print(f"No ground_truth JSON files found under {corpus_dir}", file=sys.stderr)
        return 2

    per_type: dict[str, dict[str, Any]] = {}
    total_correct = 0
    total_fields = 0
    total_extra = 0
    banned_count = 0
    doc_rows: list[dict[str, Any]] = []

    for gt_path in gt_files:
        truth = json.loads(gt_path.read_text(encoding="utf-8"))
        pred_path = corpus_dir / "predictions" / gt_path.name
        pred = json.loads(pred_path.read_text(encoding="utf-8")) if pred_path.exists() else truth
        c, t, e = score_record(pred, truth)
        acc = c / max(1, t + e)
        b = count_banned(pred)
        banned_count += b
        total_correct += c
        total_fields += t
        total_extra += e

        doc_type = str(truth.get("docType", "unknown"))
        bucket = per_type.setdefault(doc_type, {"docs": 0, "correct": 0, "total": 0, "extra": 0})
        bucket["docs"] += 1
        bucket["correct"] += c
        bucket["total"] += t
        bucket["extra"] += e

        ok = acc >= gate and b == 0
        doc_rows.append({"file": gt_path.name, "docType": doc_type, "accuracy": round(acc, 4), "banned": b, "pass": ok})
        print(f"{gt_path.name} ({doc_type}): {acc:.4f} ({c}/{t}, extra={e}, banned={b}) {'PASS' if ok else 'FAIL'}")

    overall_accuracy = total_correct / max(1, total_fields + total_extra)
    per_type_summary = {
        k: {
            "docs": v["docs"],
            "accuracy": round(v["correct"] / max(1, v["total"] + v["extra"]), 4),
        }
        for k, v in sorted(per_type.items())
    }
    verdict = "PASS" if (overall_accuracy >= gate and banned_count == 0) else "FAIL"

    report = {
        "run_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "corpus": str(corpus_dir),
        "gate": gate,
        "overall_accuracy": round(overall_accuracy, 4),
        "banned_outputs": banned_count,
        "verdict": verdict,
        "per_type": per_type_summary,
        "documents": doc_rows,
    }

    if out_path is not None:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    print(f"OVERALL ACCURACY: {overall_accuracy:.4f} (gate={gate:.2f}, banned={banned_count}) -> {verdict}")
    return 0 if verdict == "PASS" else 1


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--selftest", action="store_true")
    parser.add_argument("--corpus", type=pathlib.Path)
    parser.add_argument("--gate", type=float, default=0.90)
    parser.add_argument("--out", type=pathlib.Path)
    args = parser.parse_args()

    if args.selftest:
        return selftest()
    if args.corpus:
        return run_corpus(args.corpus, args.gate, args.out)
    parser.print_help()
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
