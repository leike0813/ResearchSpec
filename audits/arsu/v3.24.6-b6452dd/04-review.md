# ARSU Anchor Review — v3.24.6-b6452dd

## Parity Summary

| metric | value |
|---|---|
| avg section coverage | 0.9449521211216082 |
| avg rule coverage | 0.9694004547388005 |
| below section threshold | 0 |
| below rule threshold | 0 |
| output missing | 0 |
| flow retained | 0 |

## Per-Mode Assessment

| route | mode | upstream required (docs/lines) | upstream optional (docs/lines) | converted (nodes/lines) | anchor preservation | semantic gaps | flow anchors |
|---|---|---|---|---|---|---|---|
| `deep-research:full` | Full research | 28 / 7,802 | 1 / 331 | 6 / 4,612 | 100% (6/6) | none | none |
| `deep-research:quick` | Quick research brief | 13 / 3,358 | 1 / 331 | 4 / 2,520 | 100% (4/4) | none | none |
| `deep-research:review` | Research text review | 8 / 1,988 | 0 / 0 | 3 / 2,119 | 100% (3/3) | none | none |
| `deep-research:lit-review` | Evidence literature review | 14 / 3,505 | 1 / 331 | 3 / 1,999 | 100% (4/4) | none | none |
| `deep-research:three-way-scan` | WHY/HOW/WHAT scan | 6 / 1,829 | 0 / 0 | 2 / 1,562 | 100% (4/4) | none | none |
| `deep-research:fact-check` | Claim fact-check | 6 / 1,484 | 4 / 355 | 2 / 1,238 | 100% (4/4) | none | none |
| `deep-research:socratic` | Socratic research planning | 10 / 2,975 | 0 / 0 | 3 / 1,706 | 100% (4/4) | none | none |
| `deep-research:systematic-review` | Systematic review | 30 / 8,307 | 1 / 331 | 8 / 5,539 | 100% (6/6) | none | none |
| `academic-paper:full` | Full manuscript drafting | 37 / 11,137 | 3 / 615 | 7 / 7,161 | 100% (7/7) | none | none |
| `academic-paper:plan` | Guided paper planning | 15 / 3,842 | 3 / 615 | 4 / 3,643 | 100% (4/4) | none | none |
| `academic-paper:outline-only` | Outline only | 14 / 3,583 | 3 / 615 | 3 / 3,039 | 100% (4/4) | none | none |
| `academic-paper:revision` | Manuscript revision | 11 / 3,608 | 1 / 378 | 4 / 3,588 | 100% (4/4) | none | none |
| `academic-paper:revision-coach` | Revision coaching | 6 / 1,865 | 3 / 615 | 1 / 507 | 100% (4/4) | none | none |
| `academic-paper:abstract-only` | Abstract only | 8 / 2,067 | 1 / 378 | 1 / 827 | 100% (4/4) | none | none |
| `academic-paper:lit-review` | Manuscript literature review | 9 / 2,438 | 3 / 615 | 4 / 2,980 | 100% (4/4) | none | none |
| `academic-paper:format-convert` | Format conversion | 9 / 3,378 | 3 / 615 | 1 / 1,128 | 100% (4/4) | none | none |
| `academic-paper:citation-check` | Citation check | 6 / 2,090 | 1 / 378 | 2 / 2,720 | 100% (4/4) | none | none |
| `academic-paper:disclosure` | AI disclosure | 8 / 3,203 | 0 / 0 | 2 / 1,688 | 100% (3/3) | none | none |
| `academic-paper:rebuttal-audit` | Rebuttal audit | 4 / 1,495 | 3 / 615 | 1 / 507 | 100% (4/4) | none | none |
| `academic-paper-reviewer:full` | Full peer review | 22 / 6,725 | 1 / 16 | 5 / 4,020 | 83% (5/6) | converted_only:EIC Review Report | none |
| `academic-paper-reviewer:re-review` | Revision re-review | 9 / 2,763 | 0 / 0 | 3 / 2,167 | 100% (4/4) | none | none |
| `academic-paper-reviewer:quick` | Quick review | 5 / 1,310 | 0 / 0 | 1 / 779 | 67% (2/3) | converted_only:EIC Review Report | none |
| `academic-paper-reviewer:methodology-focus` | Methodology-focused review | 7 / 2,120 | 0 / 0 | 1 / 1,305 | 100% (4/4) | none | none |
| `academic-paper-reviewer:guided` | Guided review | 12 / 3,841 | 0 / 0 | 3 / 2,753 | 100% (4/4) | none | none |
| `academic-paper-reviewer:calibration` | Reviewer calibration | 13 / 4,569 | 0 / 0 | 2 / 2,364 | 25% (1/4) | gap:FNR, gap:FPR, gap:gold set | none |
| `academic-pipeline:end-to-end` | End-to-end pipeline | 26 / 10,254 | 1 / 136 | 24 / 32,388 | 80% (4/5) | none | Stage 1 RESEARCH |
| `academic-pipeline:resume_from_passport` | Resume from passport reset boundary | 9 / 5,864 | 1 / 136 | 26 / 33,341 | 40% (2/5) | gap:reset boundary, gap:awaiting_resume, gap:consumes_hash | none |
| `sr-screener:protocol` | Screening protocol | 4 / 828 | 0 / 0 | 1 / 353 | 33% (1/3) | gap:eligibility criteria, missing:inclusion and exclusion | none |
| `sr-screener:quick` | Single reviewer triage | 4 / 763 | 0 / 0 | 1 / 306 | 100% (3/3) | none | none |
| `sr-screener:pilot` | Pilot calibration | 6 / 942 | 0 / 0 | 3 / 3,039 | 100% (3/3) | none | none |
| `sr-screener:ta-screen` | Title and abstract screening | 6 / 1,078 | 0 / 0 | 5 / 3,558 | 100% (3/3) | none | none |
| `sr-screener:ft-screen` | Full text eligibility | 6 / 930 | 0 / 0 | 6 / 5,843 | 100% (3/3) | none | none |
| `sr-screener:adjudicate` | Screening conflict adjudication | 5 / 787 | 0 / 0 | 3 / 4,884 | 100% (3/3) | none | none |
| `sr-screener:audit` | Exclusion audit | 5 / 813 | 0 / 0 | 2 / 2,573 | 100% (3/3) | none | none |
| `sr-screener:report` | PRISMA report and corpus | 5 / 838 | 0 / 0 | 6 / 7,732 | 100% (3/3) | none | none |

## Per-Package Parity

| capability_id | section coverage | rule coverage | skill lines | knowledge refs | output format | flow headings |
|---|---|---|---|---|---|---|
| `analysis-evidence-synthesis` | 0.974 | 0.933 | 249 | 3 | yes | none |
| `analysis-meta-analysis` | 0.848 | 1.000 | 223 | 1 | yes | none |
| `analysis-review-response-manuscript-analysis` | 0.933 | 1.000 | 119 | 6 | yes | none |
| `analysis-risk-of-bias-assessment` | 0.947 | 1.000 | 218 | 1 | yes | none |
| `check-citation-existence-verification` | 1.000 | 1.000 | 117 | 6 | yes | none |
| `check-citation-format-compliance` | 0.952 | 1.000 | 367 | 2 | yes | none |
| `check-citation-verification-summary` | 1.000 | 1.000 | 90 | 2 | yes | none |
| `check-claim-faithfulness-audit` | 0.944 | 1.000 | 229 | 1 | yes | none |
| `check-collaboration-depth-observer` | 1.000 | 1.000 | 161 | 1 | yes | none |
| `check-compliance-check` | 0.923 | 1.000 | 235 | 2 | yes | none |
| `check-contamination-signals` | 1.000 | 1.000 | 103 | 2 | yes | none |
| `check-paper-humanization-review` | 0.800 | 1.000 | 162 | 4 | yes | none |
| `check-paper-humanization-verification` | 1.000 | 1.000 | 133 | 5 | yes | none |
| `check-passport-verifier` | 1.000 | 1.000 | 101 | 2 | yes | none |
| `check-pdf-read-preflight` | 1.000 | 1.000 | 93 | 2 | yes | none |
| `check-pre-submission-self-check` | 0.893 | 0.833 | 266 | 3 | yes | none |
| `check-reference-integrity-verification` | 0.903 | 0.816 | 339 | 2 | yes | none |
| `check-submission-package-verifier` | 1.000 | 1.000 | 94 | 3 | yes | none |
| `check-temporal-integrity-verification` | 1.000 | 1.000 | 99 | 2 | yes | none |
| `check-terminal-policy-gate` | 1.000 | 1.000 | 99 | 1 | yes | none |
| `design-argument-blueprint` | 0.943 | 1.000 | 274 | 3 | yes | none |
| `design-manuscript-structure-design` | 0.957 | 1.000 | 314 | 3 | yes | none |
| `design-methodology-design` | 0.923 | 0.714 | 225 | 4 | yes | none |
| `design-research-question-formulation` | 0.923 | 1.000 | 178 | 2 | yes | none |
| `design-review-panel-config` | 0.970 | 1.000 | 200 | 2 | yes | none |
| `design-review-response-intake` | 1.000 | 1.000 | 122 | 6 | yes | none |
| `design-review-response-workboard-planning` | 1.000 | 1.000 | 119 | 9 | yes | none |
| `design-writing-intake` | 1.000 | 1.000 | 320 | 3 | yes | none |
| `discovery-literature-monitoring` | 1.000 | 1.000 | 223 | 1 | yes | none |
| `discovery-literature-search-screening` | 0.837 | 1.000 | 317 | 6 | yes | none |
| `discovery-source-quality-grading` | 1.000 | 1.000 | 227 | 2 | yes | none |
| `generation-abstract-writing` | 1.000 | 1.000 | 208 | 3 | yes | none |
| `generation-chinese-patent-filing` | 1.000 | 1.000 | 250 | 15 | yes | none |
| `generation-figure-generation` | 0.816 | 0.667 | 226 | 2 | yes | none |
| `generation-format-rendering` | 0.970 | 1.000 | 455 | 2 | yes | none |
| `generation-humanization-reference` | 0.964 | 1.000 | 365 | 1 | yes | none |
| `generation-manuscript-drafting` | 1.000 | 1.000 | 286 | 5 | yes | none |
| `generation-report-compilation` | 0.955 | 1.000 | 269 | 2 | yes | none |
| `generation-review-response-round` | 0.950 | 1.000 | 144 | 10 | yes | none |
| `judgment-devils-advocate-stress-test` | 0.902 | 0.944 | 247 | 2 | yes | none |
| `judgment-editorial-judgment` | 0.974 | 0.800 | 201 | 2 | yes | none |
| `judgment-review-synthesis` | 0.843 | 0.731 | 279 | 1 | yes | none |
| `judgment-specialist-review` | 0.956 | 1.000 | 236 | 4 | yes | none |
| `screening-adjudicate` | 0.833 | 1.000 | 86 | 2 | yes | none |
| `screening-audit` | 1.000 | 1.000 | 92 | 2 | yes | none |
| `screening-ft-screen` | 0.833 | 1.000 | 116 | 8 | yes | none |
| `screening-pilot` | 1.000 | 1.000 | 146 | 7 | yes | none |
| `screening-protocol` | 1.000 | 1.000 | 150 | 2 | yes | none |
| `screening-quick` | 0.833 | 1.000 | 114 | 2 | yes | none |
| `screening-report` | 1.000 | 1.000 | 110 | 7 | yes | none |
| `screening-review-ballot` | 0.833 | 1.000 | 133 | 3 | yes | none |
| `screening-ta-screen` | 0.833 | 1.000 | 113 | 8 | yes | none |
| `transform-paper-humanization-revision` | 1.000 | 1.000 | 98 | 3 | yes | none |
| `transform-review-response-comment-atomization` | 1.000 | 1.000 | 123 | 9 | yes | none |
| `transform-revision-patching` | 1.000 | 1.000 | 97 | 1 | yes | none |
| `transform-revision-roadmap-parsing` | 0.839 | 0.900 | 307 | 1 | yes | none |
| `transform-socratic-mentoring` | 0.855 | 0.917 | 295 | 2 | yes | none |

## Artifact Hashes

| artifact | path | sha256 |
|---|---|---|
| maintained parity subset | `artifacts/generated/capability-parity-report.json` | `c16e5c0cb49b8920dfdbccb91bbd443c2c4a0ceafc75f66f2d69ab6f34ed7baf` |
| mode-capability review HTML | `audits/arsu/v3.24.6-b6452dd/artifacts/arsu-mode-capability-review.html` | `6936c3312fa9bbd0657251396b5c41e9bb33b9a40daa866736c1149e886b0743` |
| graph-match assessment HTML | `audits/arsu/v3.24.6-b6452dd/artifacts/arsu-mode-graph-match-assessment.html` | `6e7a71a0a8efc1f5d497a83bebca8fde7c86c5955a2d0a3ebf8ef41b7be1ba06` |
| gap semantic review HTML | `audits/arsu/v3.24.6-b6452dd/artifacts/arsu-mode-gap-semantic-review.html` | `f625114b23d17eec3f21fb89d548ff2e60424824bfc9061a2f4726f833d345f6` |

## Semantic Review

Mode coverage, flow authority and identity conclusions belong to
`05-semantic-review.md`; this generated table does not establish human confirmation.
