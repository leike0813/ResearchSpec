## ADDED Requirements

### Requirement: Navigate identifies common workflow intents

Navigate SHALL give Skill and command users the same direct guidance for manuscript humanization, research synthesis, writing, peer review, responses to reviewers, systematic screening and end-to-end paper production. Related unfinished runs take precedence. Candidate hints SHALL preserve original-request discovery for standalone work, eligibility checks and human authorization.

#### Scenario: Full humanization
- **WHEN** the user asks to remove AI-like phrasing from a manuscript without a related unfinished run
- **THEN** Navigate checks the current `paper-humanizer` profile entry, obtains run confirmation and requires plan approval before revision

#### Scenario: Diagnosis only
- **WHEN** the user asks only which passages sound machine-written
- **THEN** Navigate considers `check-paper-humanization-review` for standalone diagnosis and leaves the manuscript unchanged

#### Scenario: Distinguish reviewer and author work
- **WHEN** an author wants to respond to reviewer comments
- **THEN** Navigate considers `review-response` for the response workflow and reserves `academic-paper-reviewer` for evaluating a manuscript
