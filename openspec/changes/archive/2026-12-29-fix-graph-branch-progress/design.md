# Design

## Context

Schema 2 freezes the profile in each run. A Gate verdict or Decision choice lives on its
owning instance. The instance can still say `pending` after the control has been satisfied.
The engine derives eligibility from the records each time a CLI process loads the workspace.

In the failing trace, `plan-decision` had no round and contained `approve`. The dependency
check accepted that record, but the branch check searched for a choice on round 1 because
the consumer was `revision@1`. An empty frontier then led the CLI to blame every declared
prerequisite. Changing the raw state alone in a reproduction left the revision blocked.

## Goals / Non-Goals

**Goals**

- Keep eligibility, selector diagnostics and completion consistent across process restarts.
- Preserve the distinction between choosing work, submitting evidence and accepting it.
- Support entry at review without a fabricated earlier revision or a synthetic Gate pass.

**Non-Goals**

- No new execution authority, state file, workflow-specific switch in core or automatic migration.
- No replay of prior choices, reopening of completed runs or mutation during inspection.

## Decisions

### Match the owner and the round separately

In `src/core/runtime/graph-run.ts`, `branchSelection` distinguishes an unconditional
target, a pending choice, a selected target and an excluded target. A one-shot choice
remains visible to a numbered consumer. The template's continue edge does not gate the
initial revision. For later revisions, `candidateRounds` requires the preceding continue
record. This also supports a template whose continue option has an empty unlock list.

Writing `complete` onto control owners would leave the wrong round lookup in place and
obscure outstanding controls. A special case for the humanizer would leave other profiles
with the same mismatch.

### Separate entry reachability from the work still owed

Profile inspection needs the full set reachable from the chosen entry, including alternatives.
Completion supplies the actual instances to `selectedGraphNodeIds` so an excluded target
cannot pull its exclusive descendants into the required path. An exit reachable through
a selected option stays in scope. `graphRunCompletionReady` includes explicitly selected
optional targets. Counting every reachable node stalls deferral. Skipping every optional
node closes patent analysis before its deliverables exist.

The existing `commitGraphMutation` write plan persists newly satisfied completion with
the owning change and affected ancestors. No second write or read-time reconciliation is
needed. A parent still requires the bound child's declared handoff outputs.

### Use the declared review execution slot

`reviewRounds` derives review work from completed revisions and includes the first review
when that review is itself the entry. The same rounds govern review execution, repeatable
Gates and review Decisions. Starting at re-review therefore permits a direct exit or a
second-round revision. Starting with a fabricated revision would claim work that never ran.

The 0.3.0 humanizer preset declares `verification` as the repeatable review execution.
Each instance consumes its own candidate and the original reviewed plan. Keeping a single
verification instance would allow the first report to satisfy a later acceptance.

### Bind only materials missing from the confirmed slice

Use the static entry slice for input provenance. Using the decision-pruned completion
set here could turn excluded work into an unintended external input. For producers outside
the slice, `resolveGraphNodeInputs` looks up the consuming role in explicit handoff inputs.
Review-first entry also needs supplied revision materials until a real revision exists.
For capability nodes, the manifest must permit handoff. The citation and final integrity
manifests declare both input sources. Planned destinations cannot prove an input exists.

| Pipeline entry | Evidence needed at the boundary |
| --- | --- |
| `review` | Supplied draft for review, manuscript source for revision and initial citation report for recheck |
| `revision` | Manuscript source, review comments and initial citation report |
| `re-review` | Draft and planned review synthesis destination. Direct exit needs the supplied response and initial citation report. Continuing needs revision inputs and uses the resulting draft and response for recheck. |
| `final-integrity` | Explicit formatted draft under `manuscript_draft` |

Only a preceding Gate outside the applicable entry slice can be absent. Failed verdicts
are checked first. Material reads at consumption still enforce path and readability checks.

### Explain the requested instance

Node instructions ask the shared evaluator for the specific selector. The evaluator
retains unmet members after applying join policy and distinguishes branch or control
conditions. The CLI can then return exact eligible alternatives for the same node.
Reporting all future dependencies in status would obscure the current work and repeat
the original misleading diagnosis.

## Risks / Trade-offs

- **Frozen behavior.** A 0.2.0 run keeps its single verification node. It can resume after
  approval but cannot acquire per-round verification by upgrading the CLI. Use a newly
  confirmed 0.3.0 run when that guarantee is required.
- **False confidence from simulation.** The preset matrix supplies synthetic outputs and
  child projections. CLI tests separately exercise persistence, rejected early acceptance
  and round selectors. Neither check establishes manuscript quality.
- **Irrecoverable choices by inspection alone.** Already closed patent runs stay closed.
  An older active run with all conditions satisfied can report completion readiness until
  a legal mutation persists it. Inspection never manufactures that mutation.

## Migration Plan

Deploy the CLI and its matching package assets together. Refresh managed project
projections through the existing update path for new runs. Inspect existing runs with
`status --json` and follow the exact selector in the current frontier. Confirm that the
frozen graph and stored approval remain unchanged after recovery.

For rollback, restore the prior package and managed projections for new starts. Preserve
all run directories. Keep a compatible CLI available for active 0.3.0 runs and avoid
editing frozen graphs to downgrade them.
