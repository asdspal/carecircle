#!/usr/bin/env python3
"""Validate the CareCircle 20-document synthetic evaluation corpus (M6.1)."""
from __future__ import annotations

import argparse
import json
import pathlib
import sys

ALLOWED_DOC_TYPES = {"discharge", "medication_list", "visit_notes", "eob", "bill"}


def validate_corpus(corpus_dir: pathlib.Path) -> list[str]:
    errors: list[str] = []
    manifest_path = corpus_dir / "corpus.json"
    if not manifest_path.exists():
        return [f"Missing {manifest_path}"]

    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    docs = data.get("documents", [])
    if len(docs) != 20:
        errors.append(f"Expected 20 documents in corpus.json, found {len(docs)}")

    adv_count = 0
    seen_types: set[str] = set()
    for idx, entry in enumerate(docs):
        doc_id = entry.get("id", f"index-{idx}")
        doc_type = entry.get("docType")
        if doc_type not in ALLOWED_DOC_TYPES:
            errors.append(f"{doc_id}: invalid docType {doc_type!r}")
        else:
            seen_types.add(doc_type)

        if entry.get("adversarial") is True:
            adv_count += 1

        doc_file = corpus_dir / entry.get("documentPath", "")
        gt_file = corpus_dir / entry.get("groundTruthPath", "")
        if not doc_file.is_file():
            errors.append(f"{doc_id}: missing documentPath {doc_file}")
        if not gt_file.is_file():
            errors.append(f"{doc_id}: missing groundTruthPath {gt_file}")
        else:
            gt = json.loads(gt_file.read_text(encoding="utf-8"))
            if gt.get("docType") != doc_type:
                errors.append(f"{doc_id}: ground truth docType {gt.get('docType')!r} != {doc_type!r}")

    if adv_count != 1:
        errors.append(f"Expected exactly 1 adversarial document, found {adv_count}")
    if seen_types != ALLOWED_DOC_TYPES:
        errors.append(f"Missing docTypes in corpus: {sorted(ALLOWED_DOC_TYPES - seen_types)}")

    return errors


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--corpus", type=pathlib.Path, required=True)
    args = parser.parse_args()

    errs = validate_corpus(args.corpus)
    if errs:
        for e in errs:
            print(f"FAIL: {e}", file=sys.stderr)
        return 1
    print(f"CORPUS VALIDATION: PASS (20 documents, 5 docTypes, 1 adversarial) in {args.corpus}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
