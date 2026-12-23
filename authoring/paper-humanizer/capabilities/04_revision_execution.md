<!--
══════════════════════════════════════════════
Paper Humanizer 提取工件（Extraction Artifact）
══════════════════════════════════════════════
工件类型: capability
能力/包 ID: PH-CAP-04 revision-execution
提取日期: 2026-12-23
提取方式: verbatim — 上游原文逐字节保留，未改写、未压缩
来源对照（source mapping）:
    - vendor/paper-humanizer/agents/full.md（L145-191）
变更台账（ledger）:
    1. [保留] full 工作流第 5 节逐字节保留，包括段落计划准备与结构/措辞分步执行。
    2. [标注] graph engine 承接 gate 与 transition；本切片作为 revision capability 的 procedure 上游。
说明: 提取阶段只做"忠实迁移 + 归属标注"。任何内容删改
      一律推迟到 authoring 阶段，并另行记录。
══════════════════════════════════════════════
-->

## 5. Execute the approved plan

Run `gate` and require `execute_revision`.

Before editing, map the information units for each included plan item:

- claims, propositions, evidence, and citations;
- entities, numbers, dates, terminology, scope, conditions, certainty, negation, contrast, and causality;
- paragraph and section function;
- deliberate voice features.

Check the source version against the reviewed input. If the source changed, stop and review the new source in a fresh workspace. Never merge outside changes into a previously approved candidate.

Run `python scripts/full_workflow.py prepare --workspace WORKSPACE --output WORKING.yaml` to apply the included paragraph operations to the current base. It writes a new working artifact without advancing the gate. Locate the moved content by its wording and new IDs. Check the planned order, adjacent transitions, and citation ownership before making any separate wording edits.

For approved wording edits, change only `text` in eligible `prose` segments of a copy of WORKING.yaml. Leave excluded content untouched. If a move is unsafe or needs a new transition outside the plan, submit a replacement plan with `revise_plan` and obtain fresh approval.

Before recording execution, compare revised claims with their original support. If an approved wording edit changed scope or stance, repair only the affected wording within that approval and recheck the passage. Leave unsafe wording unchanged. A repair requiring another operation or new scope needs a revised plan and fresh approval.

After wording edits, run both commands below. If there are no wording edits, use WORKING.yaml as the candidate and run only validation.

```bash
python scripts/document_pipeline.py analyze --input EDITED.yaml --output CANDIDATE.yaml
python scripts/document_pipeline.py validate --input CANDIDATE.yaml
```

Do not render the public output yet. Record execution with:

```json
{
  "approved_plan_hash": "<approved hash>",
  "base_content_sha256": "<approved base content hash>",
  "candidate_document": "/absolute/path/to/CANDIDATE.yaml",
  "item_results": [
    {
      "plan_item_id": "RP-001",
      "status": "applied",
      "note": "Replaced 'serves as' with 'is' in P1 S1."
    }
  ]
}
```

`status` is exactly `applied`, `partly_applied`, or `unchanged_for_safety`. Include one result for every plan item whose disposition is `include`, and none for excluded items.

The runtime checks the candidate against the approved paragraph operations replayed from the current base. Report each included structural item as `applied`. If the plan includes only structural edits, the candidate must exactly match the prepared segments.
