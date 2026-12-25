# ARSU Anchor Conversion — v3.24.6-b6452dd

- registry SHA-256: `84343e97adc12005a9f48d29dc73d79afadc1c0bd1d322aad38575af09679520`
- packages tree SHA-256: `8bb765c82b8136544d4ce2b2fd2df81cb00aeb396da86992867543a466405880`
- capability count: 57 · operational: 57

## Capability Packages

| capability_id | title | class | node_kind | execution | gate | maturity | in/out | knowledge | validators | files | manifest sha12 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `analysis-evidence-synthesis` | Evidence Synthesis | analysis | producer | llm | required | operational | 1/1 | 3 | 1 | 5 | `0b8c1379c77a` |
| `analysis-meta-analysis` | Meta Analysis | analysis | producer | llm | required | operational | 1/1 | 1 | 1 | 3 | `a58ea2599384` |
| `analysis-review-response-manuscript-analysis` | Review Response Manuscript Analysis | analysis | producer | mixed | none | operational | 1/1 | 6 | 1 | 38 | `eccbfd2ec9cc` |
| `analysis-risk-of-bias-assessment` | Risk of Bias Assessment | analysis | checker | llm | required | operational | 1/1 | 1 | 1 | 3 | `83501a4db63c` |
| `check-citation-existence-verification` | Citation Existence Verification | verification | checker | script | required | operational | 1/1 | 6 | 2 | 9 | `18b1fad24556` |
| `check-citation-format-compliance` | Citation Format Compliance | verification | checker | llm | required | operational | 3/2 | 2 | 1 | 4 | `d1cca2ab2a9f` |
| `check-citation-verification-summary` | Citation Verification Summary | verification | checker | script | required | operational | 1/1 | 2 | 2 | 5 | `1dd7b7baaa16` |
| `check-claim-faithfulness-audit` | Claim Faithfulness Audit | verification | checker | llm | required | operational | 1/1 | 1 | 1 | 3 | `fe4a279da524` |
| `check-collaboration-depth-observer` | Collaboration Depth Observer | verification | observer | llm | required | operational | 1/1 | 1 | 1 | 3 | `d651c922357a` |
| `check-compliance-check` | Compliance Check | verification | observer | llm | required | operational | 1/2 | 2 | 1 | 4 | `feaf47efb7c2` |
| `check-contamination-signals` | Contamination Signals | verification | checker | script | required | operational | 1/1 | 2 | 2 | 5 | `686f10301788` |
| `check-paper-humanization-review` | Paper Humanization Review | verification | checker | mixed | none | operational | 2/2 | 5 | 1 | 8 | `dbd4915c1aee` |
| `check-paper-humanization-verification` | Paper Humanization Verification | verification | checker | mixed | none | operational | 3/1 | 5 | 1 | 8 | `8720dbdb9dc8` |
| `check-passport-verifier` | Passport Verifier | verification | checker | script | required | operational | 1/1 | 2 | 2 | 5 | `10ce560216e9` |
| `check-pdf-read-preflight` | PDF Read Preflight | verification | checker | script | required | operational | 1/1 | 2 | 2 | 5 | `9900cadaac67` |
| `check-pre-submission-self-check` | Pre-submission Self Check | verification | checker | llm | required | operational | 3/2 | 3 | 1 | 5 | `65f64768f8c4` |
| `check-reference-integrity-verification` | Reference Integrity Verification | verification | checker | llm | required | operational | 1/1 | 2 | 1 | 4 | `40a3e9dfbdcf` |
| `check-submission-package-verifier` | Submission Package Verifier | verification | checker | script | required | operational | 1/1 | 3 | 2 | 6 | `30c4e7fe6056` |
| `check-temporal-integrity-verification` | Temporal Integrity Verification | verification | checker | script | required | operational | 3/1 | 2 | 2 | 5 | `e0d04385aab4` |
| `check-terminal-policy-gate` | Terminal Policy Gate | verification | checker | llm | required | operational | 1/1 | 1 | 1 | 3 | `6f10f8c94537` |
| `design-argument-blueprint` | Argument Blueprint | design | producer | llm | required | operational | 1/1 | 3 | 1 | 5 | `06f17de0062d` |
| `design-manuscript-structure-design` | Manuscript Structure Design | design | producer | llm | required | operational | 2/1 | 3 | 1 | 5 | `25e223251bfb` |
| `design-methodology-design` | Methodology Design | design | producer | llm | required | operational | 1/1 | 4 | 1 | 6 | `0930c90fdcbc` |
| `design-research-question-formulation` | Research Question Formulation | design | producer | llm | required | operational | 1/1 | 2 | 1 | 4 | `e236cdc1b966` |
| `design-review-panel-config` | Review Panel Configuration | design | producer | llm | required | operational | 1/1 | 2 | 1 | 4 | `16cf6a08907b` |
| `design-review-response-intake` | Review Response Intake | design | producer | mixed | none | operational | 4/2 | 6 | 1 | 40 | `678e26990197` |
| `design-review-response-workboard-planning` | Review Response Workboard Planning | design | producer | mixed | required | operational | 1/1 | 11 | 1 | 43 | `d40d77b3729a` |
| `design-writing-intake` | Writing Intake | design | producer | llm | required | operational | 1/1 | 3 | 1 | 5 | `ecf071369c3f` |
| `discovery-literature-monitoring` | Literature Monitoring | discovery | producer | llm | required | operational | 1/1 | 1 | 1 | 3 | `5085f65eba27` |
| `discovery-literature-search-screening` | Literature Search And Screening | discovery | producer | llm | required | operational | 2/1 | 6 | 1 | 8 | `ae2a20535099` |
| `discovery-source-quality-grading` | Source Quality Grading | verification | checker | llm | required | operational | 1/1 | 2 | 1 | 4 | `d07cce120ecd` |
| `generation-abstract-writing` | Abstract Writing | generation | producer | llm | required | operational | 2/1 | 3 | 1 | 5 | `76bd4ce0da06` |
| `generation-chinese-patent-filing` | 中国专利申报材料 | generation | producer | mixed | advisory | operational | 2/1 | 15 | 1 | 17 | `95dac569ef7d` |
| `generation-figure-generation` | Figure Generation | generation | producer | llm | required | operational | 1/1 | 2 | 1 | 4 | `ac437d6da397` |
| `generation-format-rendering` | Format Rendering | generation | producer | mixed | required | operational | 1/1 | 2 | 1 | 4 | `d8f5afc6b587` |
| `generation-humanization-reference` | Paper Humanizer Reference Mode | generation | observer | llm | none | operational | 0/0 | 1 | 1 | 3 | `2745ad1581e8` |
| `generation-manuscript-drafting` | Manuscript Drafting | generation | producer | llm | required | operational | 3/1 | 5 | 1 | 7 | `d7afc61a5dd2` |
| `generation-report-compilation` | Research Report Compilation | generation | producer | llm | required | operational | 2/1 | 2 | 1 | 4 | `a758473ea6b5` |
| `generation-review-response-round` | Review Response Round | generation | producer | mixed | required | operational | 1/4 | 12 | 1 | 47 | `3c54ee220c92` |
| `judgment-devils-advocate-stress-test` | Devil's Advocate Stress Test | judgment | checker | llm | required | operational | 2/1 | 2 | 1 | 4 | `6ea67c2ea82d` |
| `judgment-editorial-judgment` | Editorial Judgment | judgment | producer | llm | required | operational | 2/1 | 2 | 1 | 4 | `89a32b79565a` |
| `judgment-review-synthesis` | Review Synthesis | judgment | producer | llm | required | operational | 3/1 | 1 | 1 | 3 | `44799f3b0fae` |
| `judgment-specialist-review` | Specialist Review | judgment | producer | llm | required | operational | 2/1 | 4 | 1 | 6 | `8ecec48c996f` |
| `screening-adjudicate` | Screening Conflict Adjudication | verification | checker | llm | none | operational | 4/1 | 2 | 1 | 4 | `291be19bf200` |
| `screening-audit` | Screening Exclusion Audit | verification | checker | llm | none | operational | 3/1 | 2 | 1 | 4 | `77da58046cb9` |
| `screening-ft-screen` | Full Text Screening | verification | producer | mixed | required | operational | 10/2 | 8 | 1 | 10 | `f21e936217a1` |
| `screening-pilot` | Screening Pilot Calibration | verification | producer | mixed | required | operational | 7/1 | 7 | 1 | 9 | `ff1acb14ff34` |
| `screening-protocol` | Screening Protocol | verification | producer | llm | required | operational | 1/2 | 2 | 1 | 4 | `77b346680d4f` |
| `screening-quick` | Single Reviewer Screening Triage | verification | producer | llm | none | operational | 2/1 | 2 | 1 | 4 | `2bfe6c572b8b` |
| `screening-report` | PRISMA Screening Report | verification | producer | mixed | required | operational | 8/2 | 7 | 1 | 9 | `0093dd774082` |
| `screening-review-ballot` | Independent Screening Review Ballot | verification | checker | llm | none | operational | 7/1 | 3 | 1 | 5 | `26b00393ef69` |
| `screening-ta-screen` | Title and Abstract Screening | verification | producer | mixed | required | operational | 7/3 | 8 | 1 | 10 | `dd56e87ae9a5` |
| `transform-paper-humanization-revision` | Paper Humanization Revision | transformation | producer | mixed | required | operational | 2/2 | 4 | 1 | 7 | `bd3d575b261c` |
| `transform-review-response-comment-atomization` | Review Response Comment Atomization | transformation | producer | mixed | required | operational | 1/2 | 10 | 1 | 42 | `afa0115ba2a3` |
| `transform-revision-patching` | Revision Patching | transformation | checker | mixed | required | operational | 1/2 | 1 | 1 | 3 | `fcceecad680d` |
| `transform-revision-roadmap-parsing` | Revision Roadmap Parsing | transformation | producer | llm | required | operational | 2/2 | 1 | 1 | 3 | `cb3cfb808a40` |
| `transform-socratic-mentoring` | Socratic Mentoring | transformation | producer | llm | required | operational | 1/1 | 2 | 1 | 4 | `5c9effd86f99` |

## Graph Profiles

### academic-paper

`academic-paper.yaml`

| node | kind | capability/subgraph | prerequisites | required gates |
|---|---|---|---|---|
| intake | capability | design-writing-intake | — | — |
| structure | capability | design-manuscript-structure-design | intake | — |
| argument | capability | design-argument-blueprint | structure | — |
| draft | capability | generation-manuscript-drafting | argument | — |
| cite-check | capability | check-citation-format-compliance | draft | — |
| paper-gate | gate | — | cite-check | — |
| abstract | capability | generation-abstract-writing | paper-gate | paper-gate |
| format | capability | generation-format-rendering | — | — |

### academic-paper-reviewer

`academic-paper-reviewer.yaml`

| node | kind | capability/subgraph | prerequisites | required gates |
|---|---|---|---|---|
| panel | capability | design-review-panel-config | — | — |
| specialist | capability | judgment-specialist-review | panel | — |
| da | capability | judgment-devils-advocate-stress-test | panel | — |
| editorial | capability | judgment-editorial-judgment | specialist | — |
| synthesis | capability | judgment-review-synthesis | editorial, da | — |

### academic-pipeline

`academic-pipeline.yaml`

| node | kind | capability/subgraph | prerequisites | required gates |
|---|---|---|---|---|
| research | subgraph | research-main | — | — |
| research-gate | gate | — | research | — |
| write | subgraph | academic-paper | research-gate | research-gate |
| write-gate | gate | — | write | — |
| review | subgraph | academic-paper-reviewer | write-gate | write-gate |
| review-gate | gate | — | review | — |
| revision | subgraph | review-response | review-gate | review-gate |
| re-review | subgraph | academic-paper-re-reviewer | revision | — |
| round-outcome | decision | — | re-review | — |
| citation-recheck | capability | check-citation-format-compliance | round-outcome | — |
| format | subgraph | academic-paper-format | citation-recheck | — |
| final-integrity | capability | check-reference-integrity-verification | format | — |
| final-integrity-gate | gate | — | final-integrity | — |

### minimal

`minimal.yaml`

| node | kind | capability/subgraph | prerequisites | required gates |
|---|---|---|---|---|
| rq | capability | design-research-question-formulation | — | — |
| methodology | capability | design-methodology-design | rq | — |
| literature | capability | discovery-literature-search-screening | methodology | — |
| grading | capability | discovery-source-quality-grading | literature | — |
| synthesis | capability | analysis-evidence-synthesis | grading | — |
| report | capability | generation-report-compilation | synthesis | — |

### paper-humanizer

`paper-humanizer.yaml`

| node | kind | capability/subgraph | prerequisites | required gates |
|---|---|---|---|---|
| review | capability | check-paper-humanization-review | — | — |
| plan-gate | gate | — | review | — |
| plan-decision | decision | — | plan-gate | paper-humanizer-plan |
| revision | capability | transform-paper-humanization-revision | plan-decision | paper-humanizer-plan |
| verification | capability | check-paper-humanization-verification | revision | — |
| acceptance | decision | — | verification | — |
| exit-gate | gate | — | plan-decision | — |

### research-main

`research-main.yaml`

| node | kind | capability/subgraph | prerequisites | required gates |
|---|---|---|---|---|
| research-question | capability | design-research-question-formulation | — | — |
| rq-gate | gate | — | research-question | — |
| methodology | capability | design-methodology-design | rq-gate | rq-gate |
| literature | capability | discovery-literature-search-screening | methodology | rq-gate |
| grading | capability | discovery-source-quality-grading | literature | — |
| synthesis | capability | analysis-evidence-synthesis | grading | — |
| report | capability | generation-report-compilation | synthesis | — |

### review-response

`review-response.yaml`

| node | kind | capability/subgraph | prerequisites | required gates |
|---|---|---|---|---|
| intake | capability | design-review-response-intake | — | — |
| manuscript-analysis | capability | analysis-review-response-manuscript-analysis | intake | — |
| comment-atomization | capability | transform-review-response-comment-atomization | manuscript-analysis | — |
| comment-coverage-gate | gate | — | comment-atomization | — |
| workboard | capability | design-review-response-workboard-planning | comment-coverage-gate | review-response-comment-coverage |
| strategy-gate | gate | — | workboard | — |
| round | capability | generation-review-response-round | strategy-gate | review-response-strategy |
| evidence-gate | gate | — | round | — |
| response-coverage-gate | gate | — | round | — |
| final-assembly-gate | gate | — | round | — |
| outcome | decision | — | evidence-gate, response-coverage-gate, final-assembly-gate | review-response-evidence, review-response-response-coverage, review-response-final-assembly |

### sr-screener

`sr-screener.yaml`

| node | kind | capability/subgraph | prerequisites | required gates |
|---|---|---|---|---|
| protocol | capability | screening-protocol | — | — |
| protocol-confirmation | gate | — | protocol | — |
| pilot-a | capability | screening-review-ballot | protocol-confirmation | — |
| pilot-b | capability | screening-review-ballot | protocol-confirmation | — |
| pilot | capability | screening-pilot | pilot-a, pilot-b | — |
| pilot-approval | gate | — | pilot | — |
| ta-a | capability | screening-review-ballot | pilot-approval | — |
| ta-b | capability | screening-review-ballot | pilot-approval | — |
| ta | capability | screening-ta-screen | ta-a, ta-b | — |
| ta-adjudication | capability | screening-adjudicate | ta | — |
| exclusion-audit | capability | screening-audit | ta | — |
| ta-quality | gate | — | ta-adjudication, exclusion-audit | — |
| ft-a | capability | screening-review-ballot | ta-quality | — |
| ft-b | capability | screening-review-ballot | ta-quality | — |
| ft | capability | screening-ft-screen | ft-a, ft-b | — |
| ft-adjudication | capability | screening-adjudicate | ft | — |
| ft-quality | gate | — | ft-adjudication | — |
| report | capability | screening-report | ft-quality | — |
| human-verification | gate | — | report | — |

## Verification

Actual command outcomes and repeated-generation evidence are recorded by the
maintainer in `05-semantic-review.md`. This inventory does not execute those checks.
