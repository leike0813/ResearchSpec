# Design

## Context

The main ruleset requires six host labels and the Docs build. The manual publication workflow checks the two successful push runs for the selected SHA. A single platform-independent check can protect all six cells if failures propagate to required checks.

## Goals / Non-Goals

Reduce repeated builds, prevent browser contention, and preserve fresh release evidence. Keep the supported hosts, existing operator commands, audit baselines and approval boundaries.

## Decisions

- Run shared checks once and make their result a prerequisite of the required matrix. Keep local full test discovery. Use focused platform coverage for PRs, isolate Chrome on Linux and run the complete runtime suite per cell on the release branch.
- Group converter checks with the existing tests that already verify real checked-in inputs. Use one compiled tree for the remaining commands. Unknown changes retain verification.
- Save the tested npm tarball only on main push. Select the successful CI run for that SHA in the release workflow, then verify version, clean source, SHA, size and integrity. Preserve protected publication.
- Same-release managed edits already have a recorded digest and a degraded projection state. Leave them untouched. Keep unowned files, boundary violations and incomplete upgrades blocking.
- Synchronize browser input with layout and the saved draft before testing restoration.

## Risks / Trade-offs

Focused PR coverage can miss a host-specific problem until main. Keep full verification available by manual dispatch. Expired artifacts require rerunning main push CI and checking the new package before approving publication.
