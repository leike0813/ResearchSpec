# Procedure

Generate the report with `validators/citation-verification-gate.py` using the executable report contract below.

Supply structured bibliography records with per-resolver observations gathered by user-authorized host tools. Computation is offline: missing observations remain unresolvable, never nonexistence evidence. No services or credentials are accessed.

Use JSON/YAML `{entries: [...]}` (or a root array). Each entry has citation_key
and resolver_outcomes, keyed by crossref/openalex/semantic_scholar/arxiv. Each
observation contains status (`matched`, `unmatched`, `unreachable`, `skipped`)
and queried_by (`id` or `title` for matched/unmatched, null otherwise). Preserve
the citation metadata and evidence accompanying those observations. Missing
outcomes are allowed and reported as not_checked.

For a title lookup, accept only an exact normalized title under the base,
dotted-acronym, or Chinese-aware form defined by the resolver protocol. A
similarity score at or above 0.70 is not sufficient to mark a title candidate
matched. A DOI or other identifier must also match exactly, and its title
cross-check still applies. Semantic Scholar Tier 0 additionally requires the
first author's family name to match case-insensitively. An arXiv record is
applicable only when the citation has an arXiv ID. A title-only arXiv miss is
coverage, not unmatched evidence.

1. Resolve each reference through the declared index/API matrix and preserve every
   resolver outcome, including skipped, unreachable, matched, and unmatched.
2. Use the degradation registry when services are unavailable; distinguish an
   outage from evidence that an identifier does not exist.
3. Return `lookup_verified: true | false | unresolvable`. `false` is reserved for
   an ID-keyed unmatched result with no matching resolver; title-only unmatched,
   all-skipped/manual input, and unavailable coverage remain `unresolvable`.
4. Preserve any supplied retraction-status finding as a separate bibliographic
   integrity fact. Do not infer it from a legacy field or decide terminal policy
   in this checker.
5. `unresolvable` must never be treated as pass, and no missing source or status
   may be filled from model memory.

This procedure reports the supplied lookup evidence only. A DOI string or apparent DOI format does not establish that the cited work exists or matches; report resolution as unchecked unless a resolver observation supports it. Keep DOI observations and any retraction advisory separate, and do not turn either into a manuscript verdict or terminal policy choice.

## Output Format

Structured verifier findings from the script, including resolver outcomes and any
retraction advisory.
