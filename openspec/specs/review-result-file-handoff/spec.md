# Review Result File Handoff Specification

## Purpose

Provide a task-local transport for explicit browser review exports so a host Agent can read complete validated results without browser download support, while preserving frozen review and workflow authority boundaries.

## Requirements

### Requirement: Review sessions deliver results to fixed task-local files
The system SHALL serve a retained frozen review through a local or trusted LAN session and publish explicit exports to `result.json` beside the retained workspace with immutable history at `results/<submission-id>.json`. When a generic v2 export includes image annotations, the host SHALL also derive a read-only Agent image evidence pack beside the submission without embedding rasters in drafts or `result.json`.

#### Scenario: Browser cannot download
- **WHEN** the reviewer exports either current review protocol in a connected session
- **THEN** the complete result is saved without invoking browser download and the page shows the saved path only after acknowledgement

#### Scenario: Sources or workflow files exist nearby
- **WHEN** an export is saved
- **THEN** the receiver writes only its review result resources and never modifies source captures, manuscript, SQLite, handoff or graph files

#### Scenario: Submission with image annotations derives Agent visual evidence
- **WHEN** a generic v2 submission contains one or more image annotations
- **THEN** the host writes `results/<submission-id>.image-evidence/` (mirrored to `image-evidence/`) containing `manifest.json`, `summary.md`, annotated overview visuals, and per-comment ROI crops, and reports `image_evidence_path` on the `review_saved` receipt while leaving non-image receipts unchanged

#### Scenario: Local rasterizer unavailable or offline result handoff
- **WHEN** no local SVG-to-PNG converter is installed or a reviewer exports a v2 result offline
- **THEN** submission persistence succeeds with deterministic SVG evidence and structured summaries, and offline results can materialize the same evidence pack through the preparation CLI

### Requirement: Result reception validates and preserves every submission
The receiver SHALL validate each result against its separately retained snapshot before writing. It SHALL serialize publication, retain complete history before atomically publishing the current result, acknowledge only completed publication, and make identical retries idempotent. Conflicting reuse of a submission identity SHALL fail.

#### Scenario: Repeated or concurrent exports
- **WHEN** reviewers submit distinct exports concurrently or retry a completed submission
- **THEN** distinct results remain in history, a retry creates no duplicate, and an older retry does not replace a newer current result

#### Scenario: Publication fails or acknowledgement is lost
- **WHEN** a file cannot be published or the browser misses the acknowledgement
- **THEN** existing results remain readable, the page retains its draft, and the same submission can be retried without duplicate history

#### Scenario: Submitted snapshot is different
- **WHEN** a submitted result embeds altered or unrelated frozen workspace data
- **THEN** reception fails before result files are written

### Requirement: Local sessions are bounded and recoverable
Sessions SHALL reject invalid hosts, origins, tokens, paths and oversized submissions. Only prepared review, result and version endpoints are public to the grant by default, plus publication-bound local generic discussion. Extra generic resources SHALL require explicit capability grants and current publication credentials. Coordination SHALL stay host-only. Restarts SHALL preserve origin and browser drafts or report port conflicts.

#### Scenario: Unrelated page attempts a write
- **WHEN** a request lacks the session's exact origin and token or attempts to choose another output path
- **THEN** it is rejected and no project file changes

#### Scenario: Session restarts
- **WHEN** the Agent restarts the same retained snapshot
- **THEN** its original origin is reused, or a port conflict is reported without discarding drafts

#### Scenario: Browser tries to answer as coordinator
- **WHEN** a browser uses its review token to read a pending question as coordinator or supply an answer
- **THEN** the session rejects the request without changing the discussion

#### Scenario: 局域网隔离
- **WHEN** 另一台电脑持有有效讨论链接及本轮网页令牌
- **THEN** 可按授权提问和接收答复，无法访问协调端等待、领取、回复或结束操作，页面与日志均不含协调凭据

#### Scenario: 发布切换
- **WHEN** 发布新稿后旧标签发送问题或读取答案
- **THEN** 旧令牌失效，新页面不取得旧问答，已写入的提交历史仍可用

### Requirement: Agents may explicitly wait for saved results
The system SHALL provide an optional timeout- and cancellation-aware wait for successful submissions in the task, with a durable cursor for independent one-shot waits across restarts. It SHALL return exact result and history paths only after publication. Waiting SHALL NOT apply feedback or invoke model, semantic or workflow operations.

#### Scenario: Export arrives before or during a wait
- **WHEN** a valid result has been committed in this session and the Agent waits after its last observed receipt
- **THEN** it receives the next committed receipt without missing an export that arrived before the wait call

#### Scenario: Wait expires or session closes
- **WHEN** the wait times out, is cancelled or its grant is revoked
- **THEN** it terminates without changing any result, draft or workflow state

### Requirement: Explicit network scope per task
The coordinator SHALL ask once for local or trusted LAN scope and warn of HTTP exposure including later drafts. Generic LAN discussion SHALL require opt-in after explaining link access to questions, replies and model cost. Grants SHALL retain scope, port and LAN secret across pauses, restarts and publications. Revoke on completion or scope/address change before regranting. Submissions SHALL require exact origin and a separate publication token.

#### Scenario: Prior approval
- **WHEN** a grant is resumed
- **THEN** the service uses its selected address and URL without prompting again, or reports a binding failure

#### Scenario: LAN link is unknown
- **WHEN** a client requests the server root or a stale LAN URL
- **THEN** it receives neither manuscript nor submission credentials

#### Scenario: 缺省与升级
- **WHEN** 未选择讨论、沿用旧 LAN 授权或尝试用恢复参数提权
- **THEN** 维持仅审阅，禁止悄悄扩大授权，变更范围需撤销再明确选择

#### Scenario: 撤销
- **WHEN** 讨论进行时撤销任务链接
- **THEN** 等待结束，旧页面不能提问、读取答复或提交，凭旧授权不能重启
