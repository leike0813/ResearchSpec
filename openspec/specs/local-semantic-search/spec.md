# local-semantic-search Specification

## Purpose

Provide explicitly selected local multilingual semantic assistance for Procedure discovery while retaining a usable offline baseline and read-only query behavior.

## Requirements

### Requirement: Optional Runtime Installation Requires Explicit Selection

Init and update SHALL accept `--procedure-search offline|hybrid`. Interactive fresh init SHALL recommend hybrid and disclose download size and user-cache location before confirmation. Non-interactive omission and `--yes` alone SHALL NOT authorize installation. Existing selection SHALL be preserved on ordinary update. Only confirmed or explicit hybrid selection SHALL prepare runtime resources.

#### Scenario: User selects hybrid
- **WHEN** a user confirms hybrid during init or supplies an explicit hybrid option
- **THEN** bootstrap prepares locked CPU dependencies, pinned multilingual model files and catalog vectors in a shared user cache
- **AND** project configuration stores only the chosen retrieval mode

#### Scenario: Installation fails
- **WHEN** optional installation, download or self-test fails within the ten-minute preparation deadline
- **THEN** workspace initialization succeeds with the selection retained and an explicit offline fallback diagnostic

#### Scenario: Non-interactive installation is omitted
- **WHEN** fresh init omits the retrieval option, including with `--yes`
- **THEN** it selects offline without network requests or runtime installation

#### Scenario: Existing selection is refreshed
- **WHEN** ordinary update omits the retrieval option
- **THEN** it preserves selection without preparing runtime resources

### Requirement: Model Downloads Have A Verified Backup

During explicit hybrid preparation, ResearchSpec SHALL initially prefer the pinned upstream over a project-owned backup of the same revision. It SHALL verify byte counts and SHA-256 digests before publishing a model to the shared cache. Each file MAY be attempted once per source within the same preparation deadline.

#### Scenario: The upstream route fails

- **WHEN** a source returns an HTTP or transport error, stalls without data, or delivers a file that fails verification
- **THEN** preparation discards the incomplete file and attempts the other source within the remaining budget
- **AND** later files prefer the source that last delivered a verified file

#### Scenario: Neither source delivers a verified file

- **WHEN** both sources fail within the shared preparation deadline
- **THEN** preparation reports the affected file and the failure categories for the sources attempted
- **AND** the workspace retains hybrid preference and uses offline discovery without publishing the incomplete model

#### Scenario: The shared deadline expires during transfer

- **WHEN** the preparation deadline expires during a model transfer
- **THEN** preparation reports the affected file and the deadline failure, and the workspace uses offline discovery without publishing the incomplete model

#### Scenario: The pinned model is already prepared

- **WHEN** the shared cache already contains a usable model for the current revision
- **THEN** preparation reuses the cached model without downloading it from either source

### Requirement: Semantic Queries Are Bounded And Local

Hybrid search SHALL fuse offline and local semantic candidates from public catalog metadata. Queries SHALL NOT persist requests, contact external services, install dependencies, modify workspace files or repair caches. Runtime failure, missing or stale resources, and a ten-second semantic deadline SHALL produce offline results with a structured fallback reason.

#### Scenario: Local resources are ready
- **WHEN** a hybrid query finds prepared resources matching the current catalog and model
- **THEN** it uses local embeddings and lexical rank fusion
- **AND** no semantic score is represented as a probability of applicability

#### Scenario: Query cannot use local inference
- **WHEN** local inference fails, resources are unavailable or stale, or the semantic deadline expires
- **THEN** the process is terminated if needed and offline candidates return with the reason

### Requirement: Diagnostics And Dry Runs Remain Non-Executing

Status, check, ordinary doctor and search-cache inspection SHALL inspect optional search resources statically without inference, network access or writes. Only explicitly confirmed `doctor search-cache --clear` SHALL delete managed user-cache resources. Dry-run bootstrap and cache clearing SHALL disclose planned operations without writes or model execution. Missing optional resources SHALL be non-blocking diagnostics.

#### Scenario: Hybrid resources are missing
- **WHEN** doctor inspects a hybrid workspace without usable resources
- **THEN** it reports the unavailable local retrieval state without loading or repairing the model

#### Scenario: Bootstrap is a dry run
- **WHEN** hybrid bootstrap uses `--dry-run`
- **THEN** it reports the selection and planned preparation while leaving workspace and cache unchanged

#### Scenario: Cache clearing is a dry run
- **WHEN** search-cache clearing uses `--dry-run`
- **THEN** it reports deletion candidates without confirmation, deletion, lock creation or directory creation

### Requirement: Setup Disclosures And Progress Are Readable

Interactive fresh init SHALL separate a short confirmation from multiline disclosures of local discovery, model download size, extra runtime space and shared cache location. Preparation SHALL expose real download progress, index progress, preparation stages and resource reuse. Machine and quiet output SHALL suppress progress rendering.

#### Scenario: Setup is offered
- **WHEN** fresh interactive init reaches search selection
- **THEN** it displays readable disclosures before one short affirmative confirmation
- **AND** it explains that valid resources are shared across projects and queries stay local

#### Scenario: Resources are prepared
- **WHEN** selected semantic resources require installation, download or index preparation
- **THEN** human output identifies the current phase and reports actual download bytes and index work completed
- **AND** reuse, completion and failure terminate the progress display correctly

#### Scenario: Resources are reused
- **WHEN** another project prepares matching runtime, model and catalog resources
- **THEN** it reports reuse without installing or downloading again
- **AND** a changed catalog can rebuild its index while reusing the runtime and model

### Requirement: Interactive Setup Failures Offer Recovery

Interactive preparation failure SHALL show a stable reason and readable detail, then offer explicit retry or temporary offline continuation, defaulting to offline. Each retry SHALL receive a fresh ten-minute budget and reuse successfully published resources. Offline continuation SHALL retain hybrid preference and successful workspace initialization. Non-interactive failures SHALL NOT prompt or automatically retry.

#### Scenario: User retries setup
- **WHEN** interactive preparation fails and the user chooses retry
- **THEN** preparation runs again with a new budget and reports its outcome

#### Scenario: User continues offline
- **WHEN** a user chooses temporary offline continuation after one or more failures
- **THEN** initialization or update succeeds with hybrid preference retained and an explicit offline fallback
- **AND** output provides the explicit update command for later preparation

#### Scenario: Automated setup fails
- **WHEN** preparation fails without interactive input or with machine output
- **THEN** one preparation attempt returns structured failure information and usable offline discovery

### Requirement: Shared Cache Deletion Is Bounded

Clearing SHALL remove all recognized managed runtime, model, index and staging entries across versions, retaining the cache root and unknown files. It SHALL NOT follow deletion paths through symlinks or mutate project files. Preparation and clearing SHALL serialize cache mutations across processes. A live owner SHALL block competing mutation; an exited owner SHALL permit recovery. Deletion failures SHALL identify unfinished paths.

#### Scenario: Managed cache is cleared
- **WHEN** the user confirms clearing a cache containing current and older managed entries
- **THEN** all recognized entries are deleted and unknown files remain
- **AND** every sharing project retains its configuration and can fall back to offline retrieval

#### Scenario: Preparation is active
- **WHEN** another process owns active cache preparation
- **THEN** clearing reports a busy cache without deleting any resource

#### Scenario: A cache writer exited
- **WHEN** a mutation lock belongs to a process that has exited
- **THEN** a later explicit mutation can recover ownership safely

#### Scenario: A deletion path is unsafe
- **WHEN** a deletion candidate crosses a symlink or escapes the cache root
- **THEN** clearing refuses that operation without deleting the linked or external data

#### Scenario: Deletion cannot finish
- **WHEN** a managed path cannot be removed
- **THEN** the result identifies failed and completed paths and does not claim complete success

### Requirement: Hybrid first-page representation

For natural language queries with successful hybrid retrieval, the default ten results SHALL include the first two available offline candidates and the highest ranked valid semantic candidate. A candidate appearing in both lists SHALL occur once and retain evidence from both. Explicit Procedure IDs and selectors SHALL retain first priority. Page size SHALL NOT affect the underlying order.

#### Scenario: Weak overlap would hide a leading result
- **WHEN** several lower-ranked matches appear in both lists and would displace the strongest single-source matches from the default page
- **THEN** the default page still includes the two leading offline matches and the leading valid semantic match, when available
- **AND** subsequent pages retain the displaced candidates without duplicates

#### Scenario: Shared and missing candidates
- **WHEN** the semantic leader also appears among the offline leaders or one list is empty
- **THEN** the remaining places are filled in fused order from available candidates
- **AND** a shorter page request returns a prefix of the same order

### Requirement: Local inference over inherited pipes

A local CPU encoder SHALL exchange bounded requests and results via inherited pipes without requiring network access, workspace writes, or additional host permissions. The existing deadline and structured fallback SHALL still apply.

#### Scenario: Standard descriptors are available
- **WHEN** the host permits reads and writes on the inherited descriptors but the runtime cannot use socket-backed standard streams
- **THEN** a query with a working local model and index returns a hybrid result

### Requirement: Preserve strong Chinese lexical evidence

For requests containing Han characters without Latin script, hybrid discovery SHALL retain the first nine available lexical candidates and a leading semantic candidate within the default ten. For requests containing Han characters, a decisive lexical lead SHALL be eligible for first place even when several incidental matches occur in both branches. Evidence and explicit identity priority SHALL be preserved.

#### Scenario: Strong lexical lead with incidental overlap
- **WHEN** a Chinese request has a clear lexical leader and weaker terms match many semantic results
- **THEN** the strong lexical candidate can lead the page while the semantic leader remains visible

#### Scenario: No lexical evidence
- **WHEN** only semantic results are available
- **THEN** the hybrid result preserves their similarity ordering

#### Scenario: Two strong offline alternatives
- **WHEN** both leading offline matches have substantially stronger lexical evidence than the highest ranked overlapping match
- **THEN** hybrid discovery SHALL prioritize the stronger lexical alternatives without dropping the semantic leader from the default page

### Requirement: Cross-script semantic discovery

For a request containing Han characters without support for the leading lexical matches in the raw semantic candidates, semantic retrieval SHALL reduce the effect of common background similarity in mixed-script catalogs. It SHALL use only the current public catalog, its vectors and the bounded local query embedding. Results SHALL remain comparable across groups within the query and independent of catalog input order.

#### Scenario: Existing agreement
- **WHEN** at least one of the first five available lexical matches appears among the raw semantic candidates
- **THEN** the original semantic ranking and similarity scores are preserved

#### Scenario: Unrelated entries share a script
- **WHEN** a group of unrelated entries shares a strong script component with a Han request and an entry in the other group carries the distinguishing task signal
- **THEN** the matching cross-script entry can outrank the unrelated entries without a lexical match or a second inference

#### Scenario: Insufficient comparison data
- **WHEN** either script group has fewer than two entries, a centered vector has no direction, or the query contains no Han characters
- **THEN** semantic search retains unadjusted cosine similarity and the existing deterministic tie break

#### Scenario: Existing cache
- **WHEN** a valid index has already been prepared for the same catalog and model
- **THEN** the query reuses it without modifying the index or fetching resources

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

### Requirement: Strong lexical alternatives in the first five hybrid results

When the offline leader already ranks in the hybrid top five or matches a declared intent, successful hybrid search SHALL promote a leading offline alternative from the lower half of the default page into the first five when a substantially weaker overlapping result there can yield its position. This adjustment SHALL preserve the existing first result, the semantic leader, candidates already in the offline top five within the prefix, the default page membership and all match evidence.

#### Scenario: A leading alternative is obscured by weak overlap
- **WHEN** the offline leader is already in the hybrid top five or matches a declared intent
- **AND** one of the first two offline results ranks sixth through tenth and a result in positions two through five occurs in both branches, ranks outside the offline top five, is not the semantic leader and has at most two thirds of that alternative's lexical score
- **THEN** the higher priority eligible offline alternative exchanges positions with an eligible weaker result
- **AND** the other results retain their positions for that exchange

#### Scenario: No suitable overlap
- **WHEN** no eligible weaker overlap is available in the first five
- **THEN** the existing hybrid order is preserved

#### Scenario: Topic overlap without intent support
- **WHEN** the offline leader is outside the hybrid top five and matches no declared intent
- **THEN** neither offline leader is advanced by this adjustment
