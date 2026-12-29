# Patent Workflow Profiles Specification

## Purpose

Make patent preparation and research composition auditable with independent profiles that reuse the established graph engine, explicit material bindings and human-owned formal controls.

## Requirements

### Requirement: Independent Patent Profiles Own Formal Control

Patent disclosure, application, docket, intelligence and office-action profiles SHALL declare their stages, material bindings, human Gates, Decisions and revision policy as graph data. Packages SHALL perform bounded semantic work and SHALL NOT start another node or independently persist formal workflow state.

#### Scenario: Disclosure feeds application
- **WHEN** a confirmed docket run completes its disclosure subgraph and human Gate
- **THEN** the application child receives the declared disclosure bundle without a second root-run authorization

### Requirement: Docket Revision Is Budgeted And Human Controlled

Docket SHALL use the existing revision template with versioned document outputs and a human continue/complete Decision. Its default displayed budget SHALL be three rounds; additional work requires explicit budget adjustment. Material gaps SHALL remain visible and SHALL NOT be filled with fabricated technical facts.

#### Scenario: Docket requests another round
- **WHEN** a review identifies unresolved issues
- **THEN** only a confirmed continue Decision exposes the next round and the Agent checks the confirmed round budget

### Requirement: Research And Patent Work Compose In Both Directions

ResearchSpec SHALL include research-to-patent and patent-informed-paper profiles. The first SHALL consume research evidence and actual technical materials through the patent workflow. The second SHALL integrate patent and academic evidence into the existing bibliography/synthesis interfaces before the writing child. Subgraph roles SHALL be explicitly mapped.

#### Scenario: Research report becomes a patent input
- **WHEN** research-to-patent starts its patent child
- **THEN** research outputs and supplied technical materials are bound under declared roles and patent-specific prior-art analysis remains required

#### Scenario: Patent intelligence supports writing
- **WHEN** patent-informed-paper reaches writing
- **THEN** the child receives the bridge's annotated bibliography and synthesis report using the existing writing contract

### Requirement: Optional Preparation and Built-in Patent Evidence

The Intellectual property materials domain SHALL deliver patent disclosure, patent application, patent docket, and research-to-patent with their exclusive Procedures. Patent search, patent intelligence, and patent-informed paper SHALL remain available without the domain. Patent disclosure and patent intelligence SHALL reuse the same search Procedure.

#### Scenario: Patent preparation is requested before installation

- **WHEN** a user requests patent materials or the research-to-patent workflow in a workspace without the domain
- **THEN** Navigate SHALL discover its Procedure metadata and offer an explicit domain installation preview
- **AND** standalone activation and graph start SHALL require domain selection before procedure or profile activation

#### Scenario: A paper needs patent evidence

- **WHEN** the workspace has no Intellectual property materials installation
- **THEN** patent-informed paper SHALL still be able to compose patent intelligence and academic evidence into its existing writing child

#### Scenario: An existing patent run resumes after the delivery change

- **WHEN** a user installs the domain in a workspace with a supported frozen patent preparation run
- **THEN** the same run and its existing outputs SHALL remain available and child starts SHALL resolve the same profile IDs and versions

### Requirement: Patent branch choices determine the remaining work

The `patent-intelligence-branch` Decision SHALL select the exact set of analyses to complete.
The `patent-disclosure-layout` Decision SHALL determine whether the disclosure requires a
protection plan and its conditional Gate. The run SHALL wait for every selected deliverable
and control, including when a selected analysis lacks an input.

#### Scenario: Interpretation alone is sufficient

- **WHEN** search and reading are complete and the human chooses `interpret-only`
- **THEN** the run completes without a claim chart, patent map or examination policy brief

#### Scenario: One or more analyses are selected

- **WHEN** the human chooses an individual analysis, a pair or `all`
- **THEN** the run stays active until all selected analyses complete
- **AND** for `chart-and-map`, completing the map alone cannot close the run and `exam-policy` remains unavailable

#### Scenario: Protection layout is included

- **WHEN** the disclosure Gate is satisfied and the human chooses `include-layout`
- **THEN** `protection-layout` must deliver its plan before `layout-gate` can be decided
- **AND** disclosure completion waits for that Gate to be satisfied

#### Scenario: Protection layout is omitted

- **WHEN** the disclosure Gate is satisfied and the human chooses `omit-layout`
- **THEN** the disclosure can complete without a protection plan or a layout Gate verdict
