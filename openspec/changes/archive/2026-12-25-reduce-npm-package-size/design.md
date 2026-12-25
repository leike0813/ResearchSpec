# Design

## Context

The CLI reads raw plugin entries for summaries, validates capability-local knowledge and previously read bundled binaries even during planning. The stable release archive also contains all platforms.

## Goals / Non-Goals

Keep offline domain installation and review, original checks and attribution. Aim for 15 MB packed and 70 MB unpacked. Keep standalone relative resources where moving them breaks scripts or Skill links. No postinstall, dependency additions or external cache service.

## Decisions

- Exclude maintainer inputs through npm file selection. Read domain and dependency data from the assembled registry. Verify source Skill metadata in the checkout and compare installed extension and attribution files with their reviewed sources. Resolve both review templates from shared root assets while preserving manifest checks.
- Use the existing catalog for the fixed release. For a different stable commit, select required blobs from the verified Git tree with bounded requests. A full archive would transfer the other six executables.
- Request the bridge in 1 MiB ranges with up to four concurrent requests. Accept a complete initial response when the server ignores ranges. Check the total size and SHA-256 before installation.
- Reuse owned, verified project assets and the existing retained bundle. A dry run needs only metadata. Preserve local drift and let explicit setup repair acquisition failures.

## Risks / Trade-offs

First setup depends on GitHub. Bound the receipt lookup to eight seconds and allow up to five minutes to transfer the host runtime or selected release resources. Provide retry guidance before writing any project changes. Verify release journeys using controlled responses so CI stays offline for the Adapter. Retain source-controlled conversion assets for audit and regeneration.

## Migration Plan

Existing managed installations remain readable. Re-run explicit init to acquire missing resources. Roll back by installing the previous CLI release, without changing workspace schema.
