## Purpose

Provide deterministic, token-bounded discovery and on-demand activation of ResearchSpec procedures without making the host-visible Skill catalog an execution whitelist.

## Requirements

### Requirement: Runtime-Derived Procedure Catalog

ResearchSpec SHALL derive one procedure catalog at runtime from the ARSU workflow catalog, Companion catalog, core capability registry, and plugin extension registry. It SHALL NOT persist a second manually maintained procedure index or hard-code catalog counts.

#### Scenario: Catalog is loaded
- **WHEN** procedure discovery is requested
- **THEN** every current ARSU workflow, hidden Companion, core capability, and plugin extension capability appears exactly once under its existing stable identity

### Requirement: Three-Stage Progressive Disclosure

Procedure discovery SHALL expose compact candidate cards first, one selected procedure body second, and declared package resources only when needed. Search SHALL accept original Unicode natural-language requests, support bilingual offline retrieval and optional local semantic rank fusion, and return at most ten candidates by default. Candidates SHALL include declared input/output roles, query-match evidence and explicit static workspace/domain eligibility facts without implying execution permission or complete activation validity.

#### Scenario: Natural-language query is searched
- **WHEN** a caller lists procedures with a Chinese, English or mixed natural-language request
- **THEN** discovery ranks candidates from the runtime-derived catalog without requiring Agent translation
- **AND** it returns metadata, matched fields and terms, effective retrieval mode and any fallback reason rather than procedure bodies

#### Scenario: Exact procedure identity is requested
- **WHEN** a query is an exact procedure ID or selector
- **THEN** that procedure ranks first independently of semantic similarity

#### Scenario: Browsing and invalid queries are distinguished
- **WHEN** no query is supplied
- **THEN** discovery browses the catalog in stable ID order
- **WHEN** an explicitly supplied query has no meaningful content
- **THEN** discovery returns a structured query diagnostic rather than browsing

#### Scenario: Offline retrieval has no match
- **WHEN** a meaningful offline query matches no catalog metadata
- **THEN** discovery returns no candidates rather than unrelated catalog entries

#### Scenario: One procedure is inspected
- **WHEN** a caller shows `procedure:<id>`
- **THEN** the response contains its metadata, declared roles, supported activation modes, domain and profile associations and static eligibility without its full body

### Requirement: Search Pagination Binds Its Retrieval Context

Procedure query pagination SHALL bind the query, catalog content identity, effective retrieval backend and ordered candidate identities. A change to this context SHALL invalidate an earlier cursor using the existing stale-cursor diagnostic.

#### Scenario: Query changes between pages
- **WHEN** a cursor from one query is supplied with a different query or retrieval backend
- **THEN** discovery reports a stale cursor rather than mixing candidate pages

### Requirement: Shared Versioned Activation Packet

Standalone procedure instructions and graph-node instructions SHALL return schema-versioned packets built from the same validated package content. A packet SHALL identify activation mode, procedure identity and kind, title, full procedure content and SHA-256, workspace, resolved inputs and outputs, authority, package root, declared resource references and hashes, and mode-specific completion.

#### Scenario: Same package is activated in two modes
- **WHEN** a procedure is requested directly and through a graph node
- **THEN** both packets contain the same procedure identity, content, package root, resources, and content hash
- **AND** authority, resolved inputs, and completion instructions reflect their activation modes

### Requirement: Standalone Activation Is Stateless And Open-World

Standalone activation SHALL require schema `"2"` and permit ordinary project files outside `researchspec/` without creating or mutating workflow state, profiles, nodes, runs, handoffs, Gates or Decisions. Procedures MAY compose by explicit paths. Only the coordinating Agent maintains shared context and local work records. If discovery finds no match, Navigate SHALL permit clearly identified host-native work outside a governed run.

#### Scenario: Bounded one-shot work is requested
- **WHEN** the request does not need formal controls, parallel joins, or audit state
- **THEN** Navigate may return one standalone procedure packet whose completion returns ordinary output paths to the caller

#### Scenario: Sustained ordinary work is recorded outside the workspace
- **WHEN** standalone work spans sessions
- **THEN** continuity is carried by an ordinary task note outside `researchspec/`
- **AND** no run, node, or handoff state is created for that continuity

#### Scenario: Standalone work reaches a formal Gate rule
- **WHEN** a directly activated procedure contains findings relevant to a formal Gate
- **THEN** it may produce working evidence but SHALL NOT claim that the Gate was completed or confirmed

#### Scenario: No procedure matches
- **WHEN** deterministic discovery returns no suitable procedure
- **THEN** Navigate may continue with native Agent capabilities
- **AND** it SHALL state that the work is not a governed ResearchSpec run

### Requirement: Graph Activation Retains Closed-World Authority

Formal controls, parallel/join scheduling, revision rounds and auditable workflow state SHALL use graph activation. An explicitly declined or unavailable graph permits only independent ordinary work without those guarantees. Continuity alone SHALL NOT require a graph. Unfinished related runs take precedence over standalone notes, completed runs do not. Preserve frozen eligibility, role resolution, handoff, validation and exact advance rules.

#### Scenario: Governed work is requested
- **WHEN** the user's intent requires any graph-owned lifecycle feature
- **THEN** Navigate routes through profile and node selectors
- **AND** no procedure packet expands the frozen graph's legal frontier

#### Scenario: Continuity alone does not enter a graph
- **WHEN** the only reason to persist is that the user expects to continue the work later
- **THEN** Navigate keeps the work standalone with an ordinary task note
- **AND** it does not create a run

#### Scenario: User declines a recommended graph
- **WHEN** a user explicitly chooses ordinary assistance and no unfinished run owns the task
- **THEN** serve the authorized ordinary subset and identify any unavailable assurances, without recording formal outcomes or substituting an unconfirmed run

#### Scenario: Related control cannot be bypassed
- **WHEN** a user stops formal work with a related pending Gate
- **THEN** stop progression, leave the run untouched and never claim a passed Gate through an ordinary output or project note

### Requirement: Domain Selection Gates Plugin Activation

Plugin procedures SHALL be globally discoverable. Direct or graph activation SHALL fail with a structured domain-selection-required diagnostic unless at least one owning domain is selected and currently available. Discovery SHALL NOT imply installation consent.

#### Scenario: Unselected plugin procedure is requested
- **WHEN** a caller activates a globally discovered plugin procedure whose owning domains are not selected
- **THEN** ResearchSpec returns its eligible domain IDs and a domain-selection-required diagnostic without changing configuration

### Requirement: Activation Packets Recommend At Most One Native Role

Schema `"1"` standalone and graph activation packets SHALL include an advisory `delegation` object with `recommended_agent` and `reason`. A Procedure with no manifest SHALL use `coordinator`; a non-`llm` Procedure SHALL use `non-llm`; a Procedure with no declared outputs SHALL use `reference-only`; an eligible producer SHALL recommend `researchspec-executor` with `llm-producer`; and an eligible checker or observer SHALL recommend `researchspec-reviewer` with `llm-independent-review`. Reasons that do not recommend a role SHALL set `recommended_agent` to null.

#### Scenario: Pure-LLM producer packet is built
- **WHEN** either activation mode builds a packet for an `llm` producer with declared outputs
- **THEN** it recommends `researchspec-executor` for `llm-producer`

#### Scenario: Pure-LLM review packet is built
- **WHEN** either activation mode builds a packet for an `llm` checker or observer with declared outputs
- **THEN** it recommends `researchspec-reviewer` for `llm-independent-review`

#### Scenario: Procedure is not safely delegable
- **WHEN** a Procedure is `mixed`, `script`, outputless, or has no capability manifest
- **THEN** the packet recommends no native role
- **AND** its reason identifies `non-llm`, `reference-only`, or `coordinator` respectively

### Requirement: Cards Expose Static Workspace Eligibility

Procedure cards SHALL distinguish a required workspace, satisfied static selection conditions, a required domain selection, an unavailable selected domain, and unknown conditions. Discovery, inspection and activation SHALL reuse domain selection rules. Eligibility SHALL NOT grant consent or guarantee full activation validity, and SHALL NOT hide or rerank global candidates.

#### Scenario: Unselected plugin appears in discovery

- **WHEN** a plugin Procedure is discovered in a workspace without a selected owning domain
- **THEN** its card identifies the selection requirement and preserves its relevance rank

#### Scenario: Discovery occurs outside a workspace

- **WHEN** procedures are listed without a workspace
- **THEN** global discovery remains available and cards identify that activation requires a workspace

### Requirement: Pagination Includes Selection Context

Procedure pagination SHALL include its static workspace selection context in the existing cursor fingerprint in addition to retrieval context.

#### Scenario: Domain selection changes between pages

- **WHEN** workspace domain selection changes after a Procedure page was read
- **THEN** the old cursor is rejected rather than combining conflicting eligibility facts

### Requirement: Packets Carry Optional Standalone Material Context

Standalone activation packets SHALL carry supplied material bindings and their input/planned-output inspection as optional packet fields. Existing graph input resolution and completion authority SHALL remain governed by the frozen graph.

#### Scenario: Independent worker receives explicit context

- **WHEN** Navigate delegates a standalone packet with supplied materials
- **THEN** the worker receives the concrete role bindings and distinguishes inspected facts from semantic adequacy

### Requirement: Bounded research file guidance in both modes

Standalone and graph packets SHALL expose consistent ordinary-file guidance. Navigate SHALL resolve the relevant activity, safe working location, editable targets and known delivery needs before writing or delegating. Locations SHALL remain independent of workflow authority. No exhaustive plan, new task registration, host interceptor or confirmation for each intermediate file is required.

#### Scenario: Optional work expands during analysis

- **WHEN** an analysis needs new intermediate tables or an appendix within its authorized scope
- **THEN** the coordinator may adapt its internal organization without reauthorizing the task, preserving explicit output and evidence requirements

#### Scenario: Worker evaluates an existing manuscript

- **WHEN** the coordinator delegates review
- **THEN** the worker receives bounded materials and review targets, returns actual output roles and paths, and may not edit the manuscript or shared context
- **AND** if required scope cannot be conveyed, the coordinator keeps work inline and validates results against the same scope

#### Scenario: Repeated graph roles

- **WHEN** different nodes or rounds produce the same role
- **THEN** the coordinator distinguishes the producing instance and intended consumer, preserves earlier required results and uses the owning handoff for actual boundary exchange

### Requirement: Optional Package Fault Isolation

Runtime discovery and core graph operations SHALL remain usable when an individual optional extension package is invalid. Invalid packages and their dependent profiles SHALL be unavailable for activation. Explicit plugin and release validation SHALL continue to report package failures.

#### Scenario: An optional package is damaged
- **WHEN** an optional extension has a missing or invalid package file
- **THEN** core and unaffected Procedure discovery and core graph instructions and advance SHALL continue to work
- **AND** plugin checks SHALL report the invalid package and activation SHALL withhold its content

### Requirement: Offline humanization discovery

Offline Procedure discovery SHALL include manuscript humanization review among the default candidates for common Chinese, mixed-language and English requests to reduce AI-like wording.

#### Scenario: Mixed spacing and everyday language
- **WHEN** the user searches for “去AI味”, “去 AI 味”, “去除AI痕迹”, “降低机器味”, “让这段文字读起来更像人写的” or “humanize this manuscript”
- **THEN** the default result page includes `procedure:check-paper-humanization-review` without requiring an internal name

### Requirement: 整理请求由主 Agent 协调
Navigate SHALL 在有效工作区通过现有目录发现并独立激活内置 `workspace-organization`，由主 Agent 协调，保持单一基础 Skill 和既有执行权限。

#### Scenario: 用户请求整理
- **WHEN** 用户通过 Skill 或命令入口要求整理项目、接入既有材料或升级研究记录
- **THEN** 可用原始请求发现同一整理能力，按需读取指令，无须创建 Graph 或指定内部标识

#### Scenario: 仅刷新安装
- **WHEN** 用户仅要求刷新受管入口或继续写作
- **THEN** 不自动启动整理，不以能力可发现作为文件操作许可

### Requirement: Bilingual offline discovery of material and deliverable tasks

Offline Procedure discovery SHALL use bilingual concepts to surface matching candidates for research file inventory, relocation with link preservation and specialist deliverables without requiring internal identifiers. A mixed-language request MAY express the parts of a concept in different positions. A generic fragment alone SHALL NOT imply the whole compound.

#### Scenario: Trace and reorganize research files

- **WHEN** a user asks which experiment files a paper still uses or how to collect existing figures without breaking manuscript links
- **THEN** the default offline page includes workspace organization without requiring semantic search or an Agent rewrite

#### Scenario: Distinguish partial cues

- **WHEN** the query only mentions producing a new figure
- **THEN** the reference to a figure alone does not supply evidence of relocating files

#### Scenario: Discover a specific output

- **WHEN** a user requests a conference poster or a grading rubric in Chinese
- **THEN** the corresponding specialist Procedure appears on the default offline page with its existing selection conditions

### Requirement: Distinguish a requested action from its subject

Offline and hybrid Procedure discovery SHALL use complete bilingual action cues to distinguish an operation from a topic-only match. Explicit Procedure identity SHALL retain first priority. A single shared topic or input SHALL NOT establish a complete action match.

#### Scenario: Collect existing figures
- **WHEN** a user asks to relocate existing figures while preserving manuscript links
- **THEN** workspace organization ranks ahead of generating new figures in both modes

#### Scenario: Write up existing methods
- **WHEN** a user requests drafting the Methods section from lab notes
- **THEN** manuscript drafting ranks ahead of designing a new methodology in both modes

#### Scenario: A topic alone is insufficient
- **WHEN** a request asks to generate a new figure or design a research method
- **THEN** mentioning figures or methods alone does not promote file relocation or manuscript drafting as a complete action

### Requirement: Colloquial Chinese action discovery

Offline and hybrid Procedure retrieval SHALL recognize ordered Chinese cues for research tasks even when a cue spans multiple word segments. A word boundary introduced by the segmenter SHALL NOT alone suppress an otherwise complete Chinese action. Separate sentences SHALL NOT jointly establish such an action.

#### Scenario: Request evidence checking without technical terms
- **WHEN** a user asks whether the original source supports a particular statement
- **THEN** the first page includes a claim faithfulness check in both modes

#### Scenario: Distinguish screening from writing
- **WHEN** a user asks which titles and abstracts merit reading the full text
- **THEN** screening ranks ahead of abstract generation in both modes

#### Scenario: Do not combine unrelated requests
- **WHEN** separate Chinese sentences each supply only part of an operation
- **THEN** the fragments do not jointly trigger complete-action priority
