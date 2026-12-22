## Context

The writing child already produces a citation audit. The revision child returns the revised manuscript and response letter.

## Decisions

Project the first audit as initial_citation_report. Reuse check-citation-format-compliance with optional context and a checked_manuscript output required by the recheck node. Complete unlocks this node once. Format consumes the checked copy with references. Missing history requires a full check. The coordinator compares the accepted and checked materials and requests one confirmation for differences or unknown status.

Reviewers use only authorized host tools for the previewed DOI list. Deterministic checkers consume observations offline.

## Risks

A final response alone may omit earlier changes. It cannot establish an unchanged history. Preserve original materials and reports outside workflow state.
