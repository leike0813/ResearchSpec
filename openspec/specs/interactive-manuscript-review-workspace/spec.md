# Interactive Manuscript Review Workspace

## Purpose

Define a portable, local-first browser workspace that lets a person inspect manuscript context, annotate proposed work, record item-level dispositions, and return a structured handoff to the owning ResearchSpec procedure.

## Requirements

### Requirement: Review workspace uses one versioned portable contract
Generic review SHALL accept only strict `review-workspace.v2` and `review-workspace-result.v2` documents. Each result SHALL bind to the exact workspace and frozen snapshot, carry an export revision and preserve all item decisions separately from user comments. The system SHALL reject duplicate identities, invalid targets and unsupported versions before using review evidence.

#### Scenario: A frozen workspace is prepared
- **WHEN** an adapter prepares a generic workspace
- **THEN** it records unique workspace and snapshot identities, source adapter and format, ordered annotatable blocks, local assets, zero or more Agent items and workflow-authority guidance

#### Scenario: Review is exported again
- **WHEN** a reviewer exports another revision
- **THEN** the result contains a complete snapshot of the current review state

#### Scenario: Contract versions are mixed
- **WHEN** a result from another contract version is paired with a v2 workspace
- **THEN** validation rejects the pair without conversion or an alternate reader

#### Scenario: Workspace is reopened
- **WHEN** the same valid v2 workspace document is imported again
- **THEN** the same frozen body, assets, Agent items, and annotation targets are available with their original identities

#### Scenario: No Agent review item exists
- **WHEN** an Agent prepares a valid v2 workspace with an empty Agent-item list
- **THEN** the reviewer can create user comments and export a valid v2 result with an empty decision list

#### Scenario: Workspace input is invalid
- **WHEN** a v2 workspace omits required identities, contains duplicate block or item IDs, or refers to a missing block or asset
- **THEN** validation fails before the input can be treated as review evidence

#### Scenario: Result belongs to another workspace or snapshot
- **WHEN** a result names a different workspace or frozen snapshot
- **THEN** the system rejects the result before using it as review evidence

#### Scenario: Unsupported document version
- **WHEN** an unsupported generic workspace or result is supplied, even as a matching pair
- **THEN** the system rejects the input and leaves stored drafts and files untouched

### Requirement: Browser review is local and authority-neutral
The browser SHALL load retained v2 JSON from the session or explicit offline import, keep editable local drafts by workspace and snapshot, and sync only under separate task consent. It SHALL require no model service, database, remote assets or external network and never mutate manuscripts, researchspec/, handoffs or workflow state. Explicit export alone SHALL submit a complete review, keep drafts editable and increase revision on later exports.

#### Scenario: Reviewer changes a draft
- **WHEN** a reviewer edits or deletes a user comment or changes an Agent-item disposition
- **THEN** the local draft updates without altering any project file

#### Scenario: Reviewer records dispositions
- **WHEN** a reviewer changes Agent-item dispositions or notes
- **THEN** the source manuscript and all files below `researchspec/` remain unchanged

#### Scenario: Reviewer exports a handoff
- **WHEN** the reviewer explicitly exports the current review
- **THEN** the local receiver acknowledges a complete v2 result at the agreed fixed path and in immutable history; an independent explicit download remains available offline

#### Scenario: Reviewer exports twice
- **WHEN** a reviewer exports, edits the same workspace, and exports again
- **THEN** both files are independently valid complete results for the same frozen snapshot with distinct increasing export revisions

#### Scenario: Browser storage is unavailable
- **WHEN** local draft storage fails
- **THEN** the page reports that drafts will not persist and still offers explicit result export before closure

#### Scenario: 本地与主机分离
- **WHEN** 同步草稿后继续编辑并多次显式提交
- **THEN** 每次提交完整、修订号递增，主机暂存不改变稿件、项目状态、已提交证据或回执游标

### Requirement: Workspace renders manuscript formats safely
The Agent SHALL prepare the v2 static review content before browser import. The browser SHALL display selectable, annotatable text for Markdown, Quarto, and LaTeX as rendered document blocks, including formulas and local images; it SHALL display unsupported or unreliable conversion regions as inert source text rather than silently omit them. The bundled Markdown renderer SHALL support common extensions and LaTeX formulas. Quarto and LaTeX rendering SHALL use tools on the user's host. Neither the workspace nor the browser SHALL execute manuscript scripts, active HTML, remote content, or embedded links as code.

#### Scenario: Manuscript contains executable markup
- **WHEN** imported Markdown, Quarto, or LaTeX includes scripts, raw HTML, or active links
- **THEN** the browser displays only safe static content and no document code executes or remote resource loads

#### Scenario: LaTeX conversion is incomplete
- **WHEN** a custom environment, formula, or table cannot be reliably converted
- **THEN** that region remains visible as inert original LaTeX and can be annotated as its own block

#### Scenario: LaTeX manuscript is reviewed
- **WHEN** a workspace declares a single-file LaTeX manuscript or LaTeX project entry
- **THEN** the page displays its prepared selectable static document without compiling the project in the browser

#### Scenario: Quarto project can execute code
- **WHEN** a project render would run scripts, filters, or computation
- **THEN** the Agent obtains separate approval for that render and runs it in a temporary copy before preparing static review content

### Requirement: Review items preserve evidence and user intent separately
Each Agent review item SHALL retain source evidence, target context, recommended action, optional proposed text, user disposition, and user note as separate fields. A user-authored comment SHALL have its own identity, text, and immutable origin/selection context; it SHALL NOT impersonate or overwrite an Agent item. User changes SHALL NOT overwrite the original evidence or recommendation.

#### Scenario: User rejects a recommendation
- **WHEN** the reviewer excludes an Agent item and records a reason
- **THEN** the exported result retains both the original recommendation and the exclusion reason

#### Scenario: User adds an independent comment
- **WHEN** the reviewer annotates manuscript text without choosing an Agent item
- **THEN** the result includes a user comment linked to that frozen text and leaves all Agent items unchanged

### Requirement: Formal confirmation remains external
The workspace SHALL display the current Gate or Decision selector when supplied, but its result SHALL remain advisory working material. The owning Agent SHALL validate the result and retained frozen source set, compare that source set with current source before applying feedback, and return to current workflow instructions. If current source differs, the Agent SHALL show the differences and affected feedback and ask the user how to proceed before mutation. If source is unchanged but a comment has ambiguous source locations, the Agent SHALL ask before applying it. Any formal Gate or Decision SHALL require its own human confirmation and existing CLI mutation.

#### Scenario: Source has not changed
- **WHEN** the current source set matches the frozen source set and a comment has an unambiguous source location
- **THEN** the Agent processes the feedback in its owning workflow and prepares a new workspace without the processed comment

#### Scenario: Source changed after review preparation
- **WHEN** any relevant current source differs from the retained frozen source set
- **THEN** the Agent identifies the differences and affected comments and asks the user before applying feedback or preparing a replacement workspace

#### Scenario: Workspace contains a Gate recommendation
- **WHEN** the user exports a Gate-oriented result
- **THEN** no Gate attempt exists until the owning Agent re-reads current instructions and invokes the existing `decide` command after separate confirmation

### Requirement: Review snapshot remains frozen throughout a browser review
The Agent SHALL retain an exact frozen copy of the relevant source files when preparing a workspace. The browser SHALL bind every annotation to the rendered snapshot supplied in that workspace and SHALL NOT rerender current source, automatically relocate annotations, or offer manual reattachment within the same workspace. A new review round SHALL use a new workspace identity and separate draft state.

#### Scenario: Source changes while a workspace is open
- **WHEN** the project manuscript is edited after the workspace was prepared
- **THEN** the open page continues to show and annotate its original frozen document

#### Scenario: Next round begins
- **WHEN** the Agent processes feedback and prepares a revised review copy
- **THEN** the new workspace has a distinct identity and does not carry processed comments into its draft

### Requirement: Reviewer annotates visible document blocks
The reader SHALL provide contents, selectable manuscript and right comment rail. Users SHALL be able to explicitly annotate whole paragraphs, formulas, images and citations or select text in a block, including cells, footnotes, bibliography, code and raw LaTeX. It SHALL preserve unlabelled image identity and nearby context, accept whole inline atoms within a flow and adjacent prose on one source and side, and guide users to split unsupported selections.

#### Scenario: Reviewer selects a sentence
- **WHEN** a reviewer selects a text range inside one paragraph and activates “Add comment”
- **THEN** a draft comment opens for that exact visible range with its block identity, quote, and nearby context

#### Scenario: Reviewer comments on an image
- **WHEN** a reviewer comments on a captionless image as a whole object
- **THEN** the result retains the image identity, placeholder label, and adjacent text for Agent verification

#### Scenario: Selection crosses a boundary
- **WHEN** a selection spans different cells, source files, document sides or a standalone object and surrounding prose
- **THEN** the page does not create a combined annotation and prompts separate comments

#### Scenario: 连续段落
- **WHEN** 从正文段尾划至下一自然段中部，经过完整行内公式或引用
- **THEN** 只生成一条可编辑批注，导出能重建段落边界、两端上下文和中间内容，讨论可定位相同目标

#### Scenario: 篡改跨度
- **WHEN** 引用文本碰巧相同，但范围跳过中间段落、截断原子对象或跨越不可选块
- **THEN** 浏览器与接收端均拒绝该锚点，不截短或挪到邻段

### Requirement: Comments remain discoverable and editable
The right pane SHALL display Agent items and user comments in document order with visible origin labels, explicit expand/collapse controls, and editing controls for user drafts. The contents pane SHALL support at least three heading levels, folding, and section filtering; document and comment navigation SHALL work in both directions. Overlapping highlights SHALL let the reviewer choose the intended comment. Filtering or folding SHALL keep comments reachable, including items without a resolved document location. Keyboard users SHALL be able to create a whole-block comment and return focus predictably after editing.

#### Scenario: Multiple comments overlap
- **WHEN** a reviewer activates text covered by more than one comment
- **THEN** the page presents the applicable comments for explicit selection

#### Scenario: Comment has no document target
- **WHEN** an Agent item only has a broad or unresolved location
- **THEN** it remains visible in the right pane and can be opened without pretending to have a precise text highlight

#### Scenario: Reviewer navigates by keyboard
- **WHEN** focus is on an annotatable block and the reviewer invokes whole-block comment creation
- **THEN** the editor receives focus and closing it returns focus to a meaningful place in the document

### Requirement: Annotation anchors are review evidence, not source offsets
Each exported user comment SHALL retain the frozen snapshot identity, block or object identity, original visible selection, and nearby context needed for the Agent to locate it in source. The result SHALL NOT claim an exact LaTeX source offset or rewrite source from rendered-document coordinates. If a comment is removed from the draft, the next complete export SHALL omit it while earlier exports remain unchanged.

#### Scenario: Rendered text maps ambiguously to source
- **WHEN** a visible quote appears at multiple source locations despite its saved context
- **THEN** the Agent asks the user which source location to change before editing

#### Scenario: Reviewer deletes a draft comment
- **WHEN** the reviewer deletes a user comment and exports again
- **THEN** the new complete result omits that comment and retains its own later revision identity

### Requirement: Agent items use verified display locations
A v2 workspace MAY carry a display location for an Agent item separately from its original evidence target. The system SHALL validate the display block and range against the frozen document and SHALL leave an item visibly unlocated when no reliable display location exists. Display placement SHALL NOT replace source evidence or authorize source edits.

#### Scenario: Display block differs from source block
- **WHEN** an annotation's source target uses an identity that differs from its rendered block identity
- **THEN** the page uses a separately validated display location and retains the original source target unchanged

#### Scenario: Display location is invalid
- **WHEN** a placement names a missing block or an out-of-range selection
- **THEN** workspace validation rejects the placement before review

### Requirement: Verified candidate comparison remains one frozen review
A paper-humanizer v2 workspace MAY contain a paired, frozen direct base and verified candidate. The comparison SHALL identify both source files, cover every displayed block exactly once per side, and preserve all visible text. The page SHALL show paired blocks side by side with bounded phrase-level change highlights and allow independent user comments on either side. Each comment SHALL retain its side through the block identity in the complete v2 result. Plan item dispositions SHALL remain advisory and SHALL NOT edit either manuscript or confirm a Gate or Decision.

#### Scenario: Reviewer comments on removed and added text
- **WHEN** the reviewer selects text in the base and in the candidate
- **THEN** both comments export with distinct frozen block identities and valid text anchors

#### Scenario: Pairing is incomplete
- **WHEN** comparison rows omit or repeat a block or the base source is missing from the frozen manifest
- **THEN** the workspace is rejected instead of displaying a misleading comparison

#### Scenario: Direct base differs from original run input
- **WHEN** the candidate belongs to a later revision round
- **THEN** the left side shows that round's direct base and the owning verification process retains its separate original-source drift check

#### Scenario: Existing single-document v2 review opens
- **WHEN** a v2 workspace has no comparison
- **THEN** the existing one-document review and export path remains available

### Requirement: Selection tools follow the active annotation selection
The reader SHALL dismiss pending tools and anchors on cancellation, collapse, clearing or Escape, except that focus transfer to and activation of annotation or discussion controls SHALL retain the valid target through that action.

#### Scenario: Reviewer cancels without annotating
- **WHEN** a reviewer selects text and clicks blank space to cancel the selection
- **THEN** selection tools disappear and no annotation is created

#### Scenario: Reviewer activates the selection tool
- **WHEN** a reviewer selects valid text and activates its annotation tool
- **THEN** the selected range remains available and the annotation is created normally

#### Scenario: 焦点切换
- **WHEN** 鼠标松开或键盘扩选后按 Tab，再用 Enter 激活，原生选区因焦点切换收起
- **THEN** 只打开一个对应编辑器并保留原引用，取消后无空记录

#### Scenario: 新选区取代旧选区
- **WHEN** 快速由甲段改选乙段，或从正文拖出后在外侧松开
- **THEN** 仅可操作最后有效范围，无效选择不沿用甲段，取消后迟到事件不复活工具栏

#### Scenario: 保留在编辑草稿
- **WHEN** 编辑中普通划选其他文字，随后显式进入重选并确认新范围
- **THEN** 普通划选不改写草稿，重选成功保留内容，放弃重选保留原目标

### Requirement: Selection action placement follows the active end
The reader SHALL position actions by the visible moving end of the selection, keep them accessible after layout changes and avoid blocking native selection adjustment.

#### Scenario: 反向跨行
- **WHEN** 从第六行向上选到第二行，随后改变栏宽或缩放
- **THEN** 按钮靠近第二行的实际结束点，避开工具栏与屏幕边缘，批注引用仍按文档顺序

#### Scenario: 滚出视口
- **WHEN** 选区离开阅读视口又返回，期间未取消选择
- **THEN** 离屏时不留下悬空操作，返回后能继续对原选区操作

#### Scenario: 触屏或笔调整范围
- **WHEN** 长按后移动系统手柄，系统菜单占据选区附近
- **THEN** 可以完成调整并使用无遮挡的操作入口，只有最终有效范围被采用

#### Scenario: 字体回退后重新定位
- **WHEN** 在缺少首选字体的电脑反向选择多行正文，保底字体就绪后换行改变
- **THEN** 操作仍指向原范围并靠近实际端点，激活只生成一次批注，不调用 Agent

### Requirement: Substantive Revision Proactively Offers Review Choice

The coordinating Agent SHALL proactively offer browser annotation and dialogue when substantive manuscript revision needs user judgment. It SHALL prepare a browser workspace only after the user selects it, reuse an applicable task preference, and simplify minor wording edits. Browser availability SHALL remain optional; review feedback SHALL retain the existing source validation and authorization boundaries.

#### Scenario: Review preference is unspecified
- **WHEN** substantive manuscript revision needs user review and the task has no applicable review preference
- **THEN** the coordinator offers browser review and dialogue before preparing a workspace
- **AND** it waits for the user's choice without treating silence as consent

#### Scenario: Browser review is selected
- **WHEN** the user selects browser review
- **THEN** the coordinator prepares the appropriate frozen workspace and provides its session URL and result path
- **AND** it uses the existing result validation and owning task processing path

#### Scenario: Dialogue is selected
- **WHEN** the user selects dialogue or the browser cannot be used
- **THEN** the coordinator conducts the same review in conversation without making browser preparation a prerequisite

### Requirement: Ordinary Manuscript Packets Expose Existing Review Hints

Ordinary manuscript drafting and revision activation packets SHALL expose the existing annotation-intake v2 review protocol and an available packaged HTML path. Review hints SHALL advertise a review option rather than authorize preparation or manuscript mutation. Existing humanizer and review-response protocol selection SHALL remain unchanged.

#### Scenario: Ordinary manuscript procedure is activated
- **WHEN** academic-paper, manuscript drafting, revision-roadmap parsing or revision patching instructions are activated
- **THEN** the packet includes annotation-intake v2 review hints pointing to the published shared page
- **AND** no new adapter, result schema or workflow control is created

#### Scenario: No annotation candidate exists
- **WHEN** browser review is selected before Agent annotation items exist
- **THEN** the coordinator can assemble a frozen document with zero Agent items for user comments
- **AND** it does not fabricate a roadmap-to-annotation conversion

### Requirement: Preserve manuscript layout
The workspace SHALL retain the reading order and placement of inline and display math, local figures and table cells while preserving their annotation identities.

#### Scenario: Mixed content
- **WHEN** a sentence or table cell contains inline math
- **THEN** the expression stays inline and can receive a whole-object comment without splitting the visual paragraph or row

#### Scenario: Display math and examples
- **WHEN** display math occurs alongside code containing dollar delimiters
- **THEN** the equation is typeset separately, code stays literal and unrenderable math retains readable source

#### Scenario: Captured image
- **WHEN** a reference resolves unambiguously to a captured asset through a relative or encoded local path
- **THEN** the image can be enlarged and annotated with its frozen asset identity

### Requirement: Contextual editing
The reviewer SHALL be able to cancel a new note without leaving an empty submission entry and undo edits to review decisions and comments.

#### Scenario: Abandoned note
- **WHEN** the reviewer cancels the editor opened for a selection
- **THEN** no blank comment blocks submission and focus returns to the manuscript

#### Scenario: Accidental removal
- **WHEN** the reviewer deletes a note and undoes that action
- **THEN** its body and original anchor are restored

### Requirement: Reading continuity
Reviewers SHALL be able to hide side panes, navigate review items in sequence and return to their prior reading position.

#### Scenario: Follow a note
- **WHEN** a reviewer jumps to a distant note, inspects it and invokes return
- **THEN** the previously visible passage is in view again

### Requirement: Offer review before manuscript handoff
The coordinator SHALL offer annotation or dialogue at the first substantive revision judgment and before handing over a new or revised draft for review, even without an explicit request for a browser. Reuse an applicable review preference. Minor wording corrections may stay in dialogue.

#### Scenario: Draft without suggestions
- **WHEN** a draft is ready and the user has not selected a review method
- **THEN** the coordinator offers browser annotation and dialogue before closing the task, even with no Agent items, and waits before preparing a browser review

### Requirement: Review project manuscript formats
The workspace SHALL accept frozen Markdown, plain text, QMD, HTML, LaTeX files or projects, DOCX and PDF. PDF review SHALL prioritize a frozen page representation. Other inputs SHALL default to reflowable typeset content. Conversion limitations SHALL be visible to the reviewer.

#### Scenario: Rendered manuscript
- **WHEN** a document requires local conversion
- **THEN** the prepared review exposes selectable content or a readable fallback and reports missing conversion prerequisites without running manuscript code

### Requirement: Bilingual reviews preserve alignment
The workspace SHALL show explicitly paired passages in source and translation order. Both sides SHALL accept annotations and the exported snapshot SHALL retain language and alignment for each anchor.

#### Scenario: Paired passages
- **WHEN** a reviewer comments on both languages of a passage
- **THEN** each comment retains its distinct block and both map back to the same frozen pair

#### Scenario: Missing alignment
- **WHEN** a bilingual pairing omits, repeats or misattributes a block
- **THEN** preparation or import rejects the pairing rather than inferring a translation

### Requirement: Prepare review from installed instructions
Review instructions SHALL expose a runnable preparation tool with a concise capability description, supported inputs, structured results and a separate launch step. Preparation SHALL work in a CLI-only project without package resolution by the caller or script authoring.

#### Scenario: An author chooses browser annotation
- **WHEN** a coordinator supplies a manuscript and relevant local sources after browser selection
- **THEN** preparation retains a fresh validated snapshot and reports its path, template and launch inputs without starting a service or assuming network consent
- **AND** a manuscript without proposed edits has no fabricated review items

#### Scenario: A reference is unavailable
- **WHEN** a converter keeps unrendered content
- **THEN** the preparation result identifies affected blocks and limitations without printing the full manuscript

#### Scenario: Invalid request
- **WHEN** input is unsupported, missing, outside the permitted root or incompatible with the selected mode
- **THEN** preparation returns a structured error without publishing a usable snapshot or overwriting prior work

### Requirement: Preserve explicit review material
Preparation SHALL support verified bilingual groups, annotation candidates, humanization plans and verified candidate comparisons through the existing contracts.

#### Scenario: Bilingual handoff
- **WHEN** the coordinator inspects block identities and supplies ordered groups for the two documents
- **THEN** the snapshot preserves both languages and the supplied alignment and rejects missing or duplicated blocks

#### Scenario: Candidate with existing feedback
- **WHEN** the coordinator supplies a typed candidate or plan
- **THEN** the prepared review retains the original item evidence and validates supplied display locations

### Requirement: Multi-theme offline presentation with local preference persistence
The browser workspace SHALL provide six offline themes (`warm` default, `clear`, `ink`, `moss`, `abyss`, `graphite`) switchable from the header without reload. Theme changes SHALL preserve scroll position, selection, filters, drafts, and submission state. Preference SHALL stay browser-local with `warm` fallback on unavailable or unknown storage values, never altering exported results.

#### Scenario: Reviewer switches to a dark theme mid-review
- **WHEN** the reviewer opens the header theme menu, selects `abyss` or `graphite`, and closes the menu or presses Escape
- **THEN** all surfaces, paper canvas, highlights, overlays, and controls update immediately to readable dark-theme contrast without losing unsaved edits, active selection, or draft state

#### Scenario: Browser storage is unavailable or holds an unrecognized theme
- **WHEN** the page loads while browser storage is blocked or stores a retired or invalid theme ID
- **THEN** the workspace falls back to the default `warm` theme and still allows switching themes for the current session without error

### Requirement: Three-layer hierarchy and non-blocking status feedback
The workspace SHALL separate identity and submission controls in the header, reading and navigation controls in a reader toolbar, and outline and annotations in collapsible side panes. Storage warnings and post-submission receipts SHALL use non-blocking status banners showing the export revision and acknowledged `result_path` with a copy action while keeping drafts editable.

#### Scenario: Reviewer submits in a connected session
- **WHEN** the reviewer explicitly submits the current review and the local receiver acknowledges publication
- **THEN** a non-blocking banner shows the incremented export revision and exact `result_path` without locking the draft or forcing a file download

#### Scenario: Browser storage fails during review
- **WHEN** browser-local storage cannot read or write drafts
- **THEN** a visible warning banner reports memory-only drafting and keeps both explicit submission and backup result download accessible

### Requirement: Contextual inline editing and direct disposition triage
Text-selection tools SHALL appear near the selection and open a viewport-clamped inline popover editor supporting `Ctrl/Cmd+Enter` save and `Escape` cancel without blank entries or scroll loss. Agent cards SHALL expose direct disposition controls (`include`, `exclude`, `revise`, `defer`), expandable evidence, notes, source/disposition filters with empty-state reset, and undoable user comment deletion.

#### Scenario: Reviewer edits a new comment inline and saves with keyboard
- **WHEN** the reviewer selects text in a block, activates the nearby annotation tool, types feedback in the popover editor, and presses `Ctrl+Enter` or `Cmd+Enter`
- **THEN** the comment is recorded in document order without scrolling away from the selected passage and focus returns predictably

#### Scenario: Reviewer triages an Agent item directly from the card
- **WHEN** the reviewer selects a disposition on an Agent review card and optionally expands evidence or adds a user note
- **THEN** the disposition updates immediately while the original Agent evidence and recommendation remain intact

#### Scenario: Filters match no annotations
- **WHEN** active source, disposition, or search filters exclude every item
- **THEN** the annotation rail displays an explicit empty state with a one-click reset action while keeping filtered-out drafts intact

### Requirement: Responsive narrow-screen drawer navigation
At narrow viewport widths, the workspace SHALL preserve single-column manuscript readability while exposing the outline/search pane and annotation rail through a bottom navigation bar and dismissible slide-up drawers. Bilingual and candidate-comparison pairs SHALL stack cleanly on narrow screens while keeping both sides independently annotatable.

#### Scenario: Reviewer switches panes on a narrow screen
- **WHEN** the viewport is narrow and the reviewer opens the outline or annotation drawer from the bottom navigation bar and later dismisses it with Escape or the backdrop
- **THEN** the full outline or annotation list is accessible without horizontal overflow and dismissing returns cleanly to the reading canvas

### Requirement: Task-scoped review access
The coordinator SHALL obtain a network choice once per task grant, reuse the URL on restart and publication, and revoke it on completion or scope/address change. A local waiter SHALL return one durable submission per cursor.

#### Scenario: Publish and resume
- **WHEN** a reviewer refreshes the same URL after publication or restart
- **THEN** the current frozen snapshot is served and stale submissions cannot overwrite it

### Requirement: Recoverable manuscript markup
The generic reader SHALL restore unfinished browser drafts, support reselecting and dragging text boundaries in one block, and provide a full-canvas image annotation studio with inline figure overlays and point, rectangle, ellipse, polygon, arrow, line, freehand, highlighter, callout, and flat composite group marks on captured images and PDF pages.

#### Scenario: Resume editing
- **WHEN** a reviewer reloads a compact manuscript while editing a mark
- **THEN** its draft is available only on the matching snapshot and no submission occurs

#### Scenario: Composite image annotation
- **WHEN** a reviewer appends multiple related shapes under one image comment with optional style, label, or semantic intent and submits
- **THEN** the exported v2 result preserves every sub-mark in normalized coordinates under one comment identity

#### Scenario: Canvas manipulation and read-only view transforms
- **WHEN** a reviewer zooms around the cursor, pans, uses the minimap, peeks at the clean image, or rotates the canvas 90 degrees while marking an image
- **THEN** marks remain crisp at any zoom level and exported coordinates stay accurately mapped to the frozen unrotated image

#### Scenario: Inline document figure overlay
- **WHEN** an embedded figure in a reflowable manuscript or a frozen PDF page has image annotations
- **THEN** the reading view displays read-only mark overlays and a quick entry back to the image annotation studio

### Requirement: Image mark contract remains backward compatible and strict
Generic review v2 validation SHALL accept legacy four-shape marks without new fields, enforce normalized bounds and non-degenerate geometry on all extended primitives and flat groups, and keep image anchors rejected by Revision Master.

#### Scenario: Legacy four-shape results remain valid
- **WHEN** an existing v2 workspace result or draft contains minimal point, rectangle, arrow, or freehand marks without style, label, or intent fields
- **THEN** browser and host validators accept the payload unchanged

#### Scenario: Invalid geometry or nested groups are rejected
- **WHEN** a submitted mark has out-of-bounds coordinates, a zero-area polygon, empty callout text, fewer than two group members, or a nested group
- **THEN** validation rejects the payload before draft persistence or result publication

#### Scenario: Revision Master remains text and whole only
- **WHEN** an image anchor is supplied to a Revision Master feedback payload
- **THEN** Revision Master validation rejects the anchor

### Requirement: Open the manuscript directly
The generic reader SHALL open a prepared v2 session without an intermediate welcome or import screen. It SHALL show delayed loading feedback for slow loads, respect reduced motion, and retain offline v2 import.

#### Scenario: Session is ready immediately
- **WHEN** the manuscript becomes available before the loading animation starts
- **THEN** the reader displays it immediately without waiting for the animation

#### Scenario: Session takes time to load
- **WHEN** a prepared review is loading
- **THEN** the user sees loading feedback until the manuscript or a loading error appears

#### Scenario: Reduced motion
- **WHEN** a reviewer requests reduced motion and a manuscript is loading
- **THEN** the loading status remains readable without animation

#### Scenario: Offline review
- **WHEN** the reviewer opens the standalone reader and selects a valid v2 workspace from the toolbar
- **THEN** the manuscript opens with any matching local draft and can be exported offline

#### Scenario: Unsupported input
- **WHEN** a reviewer imports an unsupported document
- **THEN** the reader rejects it without switching workspaces or offering another version of the reader

### Requirement: Distribute only the current generic reader
The release and capability packages SHALL omit the generic v1 reader, its recovery links and recovery instructions. Revision Master SHALL retain its independent workbench and protocol.

#### Scenario: Packaged workbenches
- **WHEN** the release and its capability assets are assembled
- **THEN** the generic manuscript reader is v2 only and the dedicated Revision Master reader remains available

### Requirement: Paper typography is independent of controls
The generic reader SHALL default reflowable manuscripts to academic typography and provide Chinese thesis styling and a comfortable reading option independently of interface themes. It SHALL preserve semantic blocks, selection, content and review state.

#### Scenario: 离线混排
- **WHEN** 断网打开含中英文、公式、脚注、表格、图题及参考文献的稿件，且首选字体缺失
- **THEN** 实际使用项目随包提供的保底字体呈现所覆盖的文字，标点、上下标及公式可读，宽表局部滚动

#### Scenario: 偏好
- **WHEN** 在暗色界面保留白纸并切换排版，刷新后再次打开
- **THEN** 可用时恢复本机偏好，存储失败回退学术排版，六种界面主题和导出内容不受影响

### Requirement: One offline fallback family for reflowable manuscripts
项目 SHALL 随发行包提供一套具备分发许可、覆盖中文与常用西文的推荐正文字体，用于本机缺少首选字形时离线回退。连续排版 SHALL 共用固定字体栈，不提供用户字体切换、逐稿字形加工或运行时下载。

#### Scenario: 换机器后离线阅读
- **WHEN** 电脑 A 具备首选字体，电脑 B 没有对应字体，二者打开同一冻结稿
- **THEN** B 可在断网状态下从发行资源显示中文和西文，界面仍使用系统字，换行差异不改变锚点与导出引用

#### Scenario: 更换主题及排版
- **WHEN** 用户从传统学术切换到舒适阅读或学位论文，再变更界面主题
- **THEN** 正文字体栈不变，不出现字体选择项，也不创建字体偏好、字形清单或外网请求

#### Scenario: 保底字体未覆盖或加载失败
- **WHEN** 文稿有罕见字形，或保底资源不可用
- **THEN** 允许系统字体继续回退，原始文本可选择和导出，布局稳定后仍能定位原批注

### Requirement: Reading views preserve the point of attention
The reader SHALL offer paper-like continuous layout, fluid reading, full screen and review layouts, preserving a visible passage across changes in zoom, view and viewport.

#### Scenario: 切换视图
- **WHEN** 在长文中段隐藏侧栏、适宽、还原到 100% 并返回审阅
- **THEN** 始终能看到同一段，阅读时仍能划选、批注和在有授权时讨论，不显示虚构页码

#### Scenario: 窄屏
- **WHEN** 双语或候选稿在窄屏下打开抽屉及软键盘
- **THEN** 正文单栏按组堆叠，输入、取消和保存可达，关闭后回到原侧，不丢失未保存文字

### Requirement: Long document navigation follows frozen content
The reader SHALL support searchable text, active and folding outline, progress, bookmarks, figure and table destinations, local citation preview and jump history within the current snapshot.

#### Scenario: 查引文再返回
- **WHEN** 从搜索命中处通过鼠标或键盘打开可解析引文，前往文献并返回
- **THEN** 预览仅展示冻结文献，恢复原命中、侧别和位置，无法解析时保留标记且不联网

#### Scenario: 恢复阅读
- **WHEN** 按图表导航、加书签、折叠章节并在不同宽度下重开同一稿件
- **THEN** 按内容位置恢复并按需展开目标，目录和进度跟随正文，新快照不借用旧位置

### Requirement: Review rail and private reading aids
The reader SHALL offer position-aligned and compact annotation lists and a private review checklist, keeping unresolved or overlapping items reachable.

#### Scenario: 密集批注
- **WHEN** 同段有多条交叠批注且另有未定位条目
- **THEN** 卡片不遮盖，双向定位和指向高亮可用，允许明确挑选重叠项，未定位项仅在列表呈现

#### Scenario: 个人检查
- **WHEN** 勾选逻辑、方法、数据、证据、图表、表达或投稿格式，再提交
- **THEN** 只保存个人进度，结果不含检查清单，也不触发任何正式确认

### Requirement: Frozen PDF pages preserve the original layout
A prepared PDF SHALL open in its original page layout by default when available, with continuous pages, page navigation, actual size, fit width and fit page. The reader SHALL render only retained content and make fallback limitations visible.

#### Scenario: 双栏论文
- **WHEN** 审阅多栏、旋转页面及图表混排稿件，切换页码和缩放
- **THEN** 字体、列、图题及页面方向与冻结件相符，搜索命中落在对应页，跳回后保持位置

#### Scenario: 选择关联稿
- **WHEN** 提供 LaTeX 和已有 PDF
- **THEN** 仅在显式确认对应关系后允许切换，保留各自证据来源，不自动编译，不凭文件名建立映射

#### Scenario: 不可用
- **WHEN** 页面损坏、加密、资源超限、离线渲染组件缺失或准备失败
- **THEN** 明确受影响页和原因，安全时提供已冻结文本或页图，否则报告阻塞，绝不无声缺页或运行嵌入内容

#### Scenario: 同稿 PDF 与重排视图
- **WHEN** 明确关联的 LaTeX 和 PDF 在缺字体的另一台电脑打开
- **THEN** 两者沿用已核实的稿件引用和各自的来源。PDF 保留冻结页字形，重排正文可使用随包保底字体，不将重排位置写入页证据

### Requirement: Page evidence survives review round trips
PDF annotations SHALL retain frozen document identity, page, orientation-aware geometry and available text context. Search, discussion where enabled and exported evidence SHALL refer to the same selection.

#### Scenario: 文本页
- **WHEN** 跨行选择后改变缩放、滚动使页面卸载再返回并提交
- **THEN** 高亮仍贴合相同文字，页码、引用、上下文及范围可在冻结稿复核，切换显示不重复批注

#### Scenario: 扫描与图表
- **WHEN** 对扫描页、图表或不可可靠定位的公式选择区域
- **THEN** 可使用区域和图形标记批注、讨论，保留图像证据，不伪造可搜索文字或源偏移

#### Scenario: 不可靠位置
- **WHEN** 选区跨页或多列且无法确定顺序，或结果携带越界、非有限、错页坐标
- **THEN** 不推断新目标，提示分区选择，非法证据不能提交或接收
