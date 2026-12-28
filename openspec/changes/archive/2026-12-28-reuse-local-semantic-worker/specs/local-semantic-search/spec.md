# Spec Delta

## MODIFIED Requirements

### Requirement: Semantic Queries Are Bounded And Local

Hybrid search SHALL fuse offline and local semantic candidates from public catalog metadata. Queries SHALL NOT persist requests, contact external services, install dependencies, modify workspace files or repair caches. Runtime failure, missing or stale resources, and a ten-second semantic deadline SHALL produce offline results with a structured fallback reason.

#### Scenario: Local resources are ready
- **WHEN** a hybrid query finds prepared resources matching the current catalog and model
- **THEN** it uses local embeddings and lexical rank fusion
- **AND** no semantic score is represented as a probability of applicability

#### Scenario: Query cannot use local inference
- **WHEN** local inference fails, resources are unavailable or stale, or the semantic deadline expires
- **THEN** the process is terminated if needed and offline candidates return with the reason

## ADDED Requirements

### Requirement: Short-lived private inference reuse

Eligible hybrid queries MAY share a local inference worker over user-private IPC. The worker SHALL retain only reusable inference resources across requests, never cache queries or results, and exit after 60 seconds idle. It SHALL NOT listen on a network address. Preparation, diagnostics, dry runs and offline queries SHALL NOT start or refresh this worker.

#### Scenario: Separate commands reuse prepared resources
- **WHEN** another command finds current resources and an idle worker for the same user, runtime and model generation
- **THEN** it can reuse the worker with the same results and deadline as an independent query
- **AND** successful inference restarts the idle interval

#### Scenario: Private IPC is unavailable
- **WHEN** private IPC is unsafe, blocked, busy or unavailable
- **THEN** the query can use isolated inference within the remaining budget without granting extra permissions

#### Scenario: Cached resources change
- **WHEN** a later command sees removed or stale resources
- **THEN** it reports the normal offline fallback even if a worker is alive
- **AND** replacing the runtime or model prevents reuse of the previous generation
