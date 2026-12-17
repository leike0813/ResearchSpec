# Proposal

## Why

In a project initialized with only the CLI, the advertised package import can fail. The coordinator must locate the runtime, write code to capture and assemble a snapshot, and inspect blocks to notice missing media.

## What Changes

- Expose an installed, parameterized preparation tool through review instructions. Describe accepted inputs, expected output, limitations and the separate session command.
- Support a single manuscript, explicit bilingual alignment, authored feedback and the independent review-response handoff. Report degraded content before launch.
- Preserve the existing choice of review method and require a fresh scope choice before each session.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interactive-manuscript-review-workspace` adds preparation from ordinary files and a discoverable invocation contract.
- `revision-master-review-workspace` adds task-scoped preparation through the same tool.

## Impact

Affects the packaged review scripts, instructions, Navigate guidance, tests and documentation. No new top-level command, service, dependency, model call or change to the result protocols.
