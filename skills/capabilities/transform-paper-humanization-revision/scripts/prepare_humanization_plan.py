#!/usr/bin/env python3
"""Apply approved paragraph-plan operations without owning research workflow state."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Sequence

from document_pipeline import (
    JsonArgumentParser,
    PipelineError,
    dump_artifact,
    load_artifact,
    paragraph_blocks,
    protected_content,
    restructure,
    segment_source,
    stdout_envelope,
    validate_document,
    write_atomic,
)

RISKS = {"high", "medium", "low"}
RECOMMENDATIONS = {"include", "optional", "defer"}
DISPOSITIONS = {"include", "exclude", "pending"}
ITEM_KEYS = {
    "item_id",
    "finding_ids",
    "locators",
    "operation",
    "expected_effect",
    "preservation_constraints",
    "risk",
    "recommendation",
    "disposition",
}


def fail(code: str, message: str) -> None:
    raise PipelineError(code, message)


def require_keys(value: dict[str, Any], expected: set[str], context: str) -> None:
    actual = set(value)
    if actual != expected:
        missing = sorted(expected - actual)
        extra = sorted(actual - expected)
        fail("invalid_payload", f"{context} keys are invalid; missing={missing}, extra={extra}")


def require_string(value: Any, context: str) -> None:
    if not isinstance(value, str) or not value.strip():
        fail("invalid_payload", f"{context} must be a non-empty string")


def require_string_list(value: Any, context: str) -> None:
    if not isinstance(value, list) or not value:
        fail("invalid_payload", f"{context} must be a non-empty string array")
    for index, item in enumerate(value):
        require_string(item, f"{context}[{index}]")


def require_enum(value: Any, allowed: set[str], context: str) -> None:
    if not isinstance(value, str) or value not in allowed:
        fail("invalid_payload", f"{context} must be one of {sorted(allowed)}")


def read_plan(path: Path) -> dict[str, Any]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except OSError as exc:
        fail("plan_read_failed", f"cannot read plan: {path}: {exc}")
    except json.JSONDecodeError as exc:
        fail("invalid_payload", f"plan must be JSON: {exc}")
    if not isinstance(payload, dict) or not isinstance(payload.get("items"), list):
        fail("invalid_payload", "plan.items must be an array")
    return payload


def validate_edit(value: Any, context: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        fail("invalid_payload", f"{context} must be an object")
    if "move" in value:
        side = "before" if "before" in value else "after"
        expected = {"move", side}
        if "cross_section" in value:
            expected.add("cross_section")
    elif "split" in value:
        expected = {"split", "offset"}
        if not isinstance(value.get("offset"), int) or isinstance(value.get("offset"), bool) or value["offset"] < 1:
            fail("invalid_payload", f"{context}.offset must be a positive integer")
    else:
        expected = {"merge"}
    require_keys(value, expected, context)
    for key in expected - {"offset", "cross_section"}:
        require_string(value[key], f"{context}.{key}")
    if "cross_section" in value and not isinstance(value["cross_section"], bool):
        fail("invalid_payload", f"{context}.cross_section must be a boolean")
    return value


def collect_edits(plan: dict[str, Any]) -> tuple[list[dict[str, Any]], bool]:
    edits: list[dict[str, Any]] = []
    wording_authorized = False
    for index, item in enumerate(plan["items"], start=1):
        context = f"plan.items[{index - 1}]"
        if not isinstance(item, dict):
            fail("invalid_payload", f"{context} must be an object")
        optional = {"paragraph_edit"} if "paragraph_edit" in item else set()
        require_keys(item, ITEM_KEYS | optional, context)
        require_string(item["item_id"], f"{context}.item_id")
        if not item["item_id"].startswith("RP-"):
            fail("invalid_payload", f"{context}.item_id must use RP- prefix")
        require_string_list(item["finding_ids"], f"{context}.finding_ids")
        require_string_list(item["locators"], f"{context}.locators")
        for key in ("operation", "expected_effect"):
            require_string(item[key], f"{context}.{key}")
        require_string_list(item["preservation_constraints"], f"{context}.preservation_constraints")
        require_enum(item["risk"], RISKS, f"{context}.risk")
        require_enum(item["recommendation"], RECOMMENDATIONS, f"{context}.recommendation")
        require_enum(item["disposition"], DISPOSITIONS, f"{context}.disposition")
        if item["disposition"] == "pending":
            fail("pending_plan_items", f"{context}.disposition must be include or exclude before preparation")
        if "paragraph_edit" in item:
            edit = validate_edit(item["paragraph_edit"], f"{context}.paragraph_edit")
            if item["disposition"] == "include":
                edits.append(edit)
        elif item["disposition"] == "include":
            wording_authorized = True
    return edits, wording_authorized


def check_candidate(expected: dict[str, Any], candidate: dict[str, Any], *, wording_authorized: bool) -> None:
    validate_document(candidate, require_fresh=True)
    if candidate["source"] != expected["source"] or candidate["manifest_sha256"] != expected["manifest_sha256"]:
        fail("invalid_candidate_structure", "candidate source or structure differs from the approved replay")
    if candidate["segments"] == expected["segments"]:
        return
    if not wording_authorized:
        fail("invalid_candidate_content", "no wording changes were approved")

    # The manifest excludes prose, so reparse to catch new markup, breaks and paragraph swaps.
    text = "".join(part["text"] for part in candidate["segments"])
    parsed, _ = segment_source(text, candidate["source"]["format"])
    before, boundaries = paragraph_blocks(expected["segments"])
    after, revised_boundaries = paragraph_blocks(parsed)
    if boundaries != revised_boundaries or protected_content(parsed) != protected_content(expected["segments"]):
        fail("invalid_candidate_structure", "wording edits changed protected syntax or paragraph boundaries")
    removed, added = set(), set()
    for old, new in zip(before, after, strict=True):
        original = "".join(part["text"] for part in old).strip()
        revised = "".join(part["text"] for part in new).strip()
        if original != revised:
            removed.add(original)
            added.add(revised)
    if (removed & added) - {""}:
        fail("invalid_candidate_structure", "paragraph order differs from the approved plan")


def build_parser() -> argparse.ArgumentParser:
    parser = JsonArgumentParser(description="Apply approved Paper Humanizer paragraph operations.")
    parser.add_argument("--input", required=True, help="fresh base document artifact")
    parser.add_argument("--plan", required=True, help="approved humanization plan JSON")
    parser.add_argument("--output", required=True, help="new working document artifact")
    parser.add_argument("--candidate", help="optional analyzed candidate to compare with the approved replay")
    parser.add_argument("--overwrite", action="store_true", help="replace an existing output")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    try:
        args = build_parser().parse_args(argv)
        input_path = Path(args.input)
        plan_path = Path(args.plan)
        output_path = Path(args.output)
        reserved = {input_path.resolve(), plan_path.resolve()}
        if output_path.resolve() in reserved:
            fail("invalid_arguments", "--output must differ from --input and --plan")
        document = load_artifact(input_path)
        validate_document(document, require_fresh=True)
        edits, wording_authorized = collect_edits(read_plan(plan_path))
        working = restructure(document, edits) if edits else document
        if args.candidate:
            candidate_path = Path(args.candidate)
            if candidate_path.resolve() in reserved | {output_path.resolve()}:
                fail("invalid_arguments", "--candidate must differ from input, plan, and output")
            check_candidate(working, load_artifact(candidate_path), wording_authorized=wording_authorized)
        write_atomic(output_path, dump_artifact(working), overwrite=args.overwrite)
        stdout_envelope(
            ok=True,
            command="prepare",
            artifact=str(output_path.resolve()),
            summary={
                "operation_count": len(edits),
                "candidate_checked": bool(args.candidate),
                "wording_authorized": wording_authorized,
                "source_sha256": working["source"]["sha256"],
                "segment_count": len(working["segments"]),
            },
            error=None,
        )
        return 0
    except PipelineError as exc:
        sys.stderr.write(exc.message + "\n")
        stdout_envelope(ok=False, command="prepare", artifact=None, summary={}, error={"code": exc.code, "message": exc.message})
        return 2
    except Exception as exc:  # pragma: no cover - stable failure contract
        message = f"unexpected prepare failure: {exc}"
        sys.stderr.write(message + "\n")
        stdout_envelope(ok=False, command="prepare", artifact=None, summary={}, error={"code": "internal_error", "message": message})
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
