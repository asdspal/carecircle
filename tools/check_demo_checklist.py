#!/usr/bin/env python3
"""Check docs/DEMO_CHECKLIST.md for completeness and existing evidence files (M7.4)."""
from __future__ import annotations

import argparse
import pathlib
import re
import sys

ROW_RE = re.compile(
    r"^\|\s*(?P<scenario>[^|]+?)\s*\|\s*(?P<status>PASS|FAIL|PENDING)\s*\|\s*`(?P<evidence>[^`]+)`\s*\|\s*(?P<date>\d{4}-\d{2}-\d{2})\s*\|"
)


def check_checklist(checklist_path: pathlib.Path, evidence_dir: pathlib.Path) -> list[str]:
    if not checklist_path.is_file():
        return [f"Checklist file not found: {checklist_path}"]
    errors: list[str] = []
    rows = 0
    for line in checklist_path.read_text(encoding="utf-8").splitlines():
        m = ROW_RE.match(line)
        if not m:
            continue
        rows += 1
        scenario = m.group("scenario")
        status = m.group("status")
        ev_rel = m.group("evidence")
        if status != "PASS":
            errors.append(f"{scenario}: status is {status} (expected PASS)")
        ev_path = pathlib.Path(ev_rel)
        if not ev_path.is_file() and not (evidence_dir / ev_path.name).is_file():
            errors.append(f"{scenario}: missing evidence file {ev_rel}")
    if rows == 0:
        errors.append("No checklist rows matched expected markdown table format")
    return errors


def selftest() -> int:
    sample = "| Demo boot | PASS | `docs/evidence/boot.txt` | 2026-11-28 |"
    m = ROW_RE.match(sample)
    assert m is not None and m.group("status") == "PASS"
    print("CHECK_DEMO_CHECKLIST SELFTEST: PASS")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--selftest", action="store_true")
    parser.add_argument("--checklist", type=pathlib.Path)
    parser.add_argument("--evidence", type=pathlib.Path, default=pathlib.Path("docs/evidence"))
    args = parser.parse_args()

    if args.selftest:
        return selftest()
    if not args.checklist:
        parser.print_help()
        return 1
    errs = check_checklist(args.checklist, args.evidence)
    if errs:
        for e in errs:
            print(f"FAIL: {e}", file=sys.stderr)
        return 1
    print(f"DEMO CHECKLIST VERIFICATION: PASS ({args.checklist})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
