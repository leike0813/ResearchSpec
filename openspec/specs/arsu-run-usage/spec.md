## Purpose
Define the current graph-based protocol by which ARSU Skills enter, run, and compose ResearchSpec runs.

## Requirements

### Requirement: Current File-Based ARSU Runtime Protocol

Standalone procedures SHALL exchange explicit ordinary project-relative paths without hidden state or mutations to `researchspec/`. Local work records SHALL remain outside the runtime protocol and SHALL NOT be scanned, validated or mutated by the CLI. Graph execution SHALL retain `status -> instructions <selector> -> start/decide/advance -> status` with CLI-only state mutations.

#### Scenario: Standalone procedures compose
- **WHEN** one direct procedure's output is needed by another
- **THEN** the Agent passes explicit ordinary project-relative paths without creating hidden activation state

#### Scenario: Capability producer runs under a graph
- **WHEN** a graph node procedure creates a boundary deliverable
- **THEN** it records declared roles and paths through the owning run handoff and requests the packet's exact `advance node:` selector

#### Scenario: Producer completes ordinary work
- **WHEN** a graph producer creates a boundary deliverable
- **THEN** it reports the declared output roles and paths before validated advance

#### Scenario: Standalone procedure attempts workflow mutation
- **WHEN** a standalone procedure directs the Agent to write run, node, Gate, Decision, profile, or handoff state
- **THEN** that instruction is treated as a package defect and no workflow state changes

#### Scenario: Producer attempts internal progression
- **WHEN** any procedure instructs the Agent to choose an undeclared phase or graph action
- **THEN** the activation packet and engine frontier remain authoritative

#### Scenario: Task notes stay outside the runtime protocol
- **WHEN** a workspace contains local work records beside the research materials
- **THEN** the CLI does not scan, validate, or mutate them
- **AND** they do not affect any run, node, or frontier

### Requirement: Graph Entry And Child Run Authorization

A root run SHALL require a human-confirmed profile entry summary. Nodes and bound child runs authorized
by that frozen graph SHALL not require another run-level confirmation, while every declared Gate and
Decision SHALL retain its own confirmation. A child run SHALL carry a typed parent binding and SHALL
not expand the authority granted by the parent graph.

#### Scenario: Confirmed parent reaches a child profile

- **WHEN** an eligible parent child-profile node is started
- **THEN** exactly one bound child run is created with inherited run authorization
- **AND** the child still pauses at each of its declared Gates and Decisions

#### Scenario: Child requests undeclared work

- **WHEN** a child attempts to start a node or profile outside its frozen binding
- **THEN** the request is rejected without changing either run

#### Scenario: Declared Gate is reached

- **WHEN** a run reaches a formal Gate
- **THEN** the frontier exposes the Gate selector and no downstream node is eligible until the human
  confirms a verdict and the graph prerequisites are satisfied
