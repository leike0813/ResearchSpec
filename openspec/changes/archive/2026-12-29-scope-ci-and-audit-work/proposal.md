# Proposal

## Why

The core suite repeatedly copies every plugin and launches a separate CLI for
each vendor profile step. Regenerating audit records also changes timestamps
and carries unrelated vendor evidence into the diff.

## What Changes

- Run vendor-specific coverage once on the designated Linux job. Keep
  cross-platform runtime checks and real CLI and installed package journeys.
- Preserve the reviewed offline HTML tool guidance when regenerating patent packages.
- Review the three changed patent maintenance inputs and refresh the current
  decision and manifest under the existing patent upstream maintenance rules.
- Limit submodule checkout to the inputs each job exercises.
- Make machine records reproducible and scope each audit to its inputs.
  Keep reviewer decisions separate from generated observations.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mvp-release-readiness` defines the scope of runtime and vendor checks.
- `arsu-maintenance` binds the maintained capability subset and shared thresholds.
- `own-vendor-maintenance` binds each catalog entry and its parity evidence.

## Impact

CI, test runners, integration fixtures, package authoring, maintainer scripts and current audit
records change. No CLI runtime, registry loading or user workspace changes.
