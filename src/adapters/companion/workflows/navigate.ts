import type { CompanionWorkflowSource } from "../types.js";
import { renderLiteratureSourcePolicyProjection } from "../../../literature-adapters/provider-policy.js";
import { MANUSCRIPT_PREPARATION_GUIDANCE } from "../../../manuscript-guidance.js";

const GRAPH_REASONS = "formal Gates or Decisions, parallel or joined execution, child profiles, revision rounds, or auditable workflow state";

export const navigateWorkflow = {
  id: "navigate",
  name: "ResearchSpec Navigate",
  description: "Use for literature synthesis, manuscript writing or revision, evidence checks, peer review, reviewer replies, patent research or document preparation, Chinese software copyright registration materials (软著, R11), and continuing research work in a ResearchSpec project, even when the request does not name ResearchSpec. Navigate discovers the relevant procedure or governed workflow and carries the work through its current instructions.",
  instructions: renderNavigateExecutionGuidance("skill"),
} satisfies CompanionWorkflowSource;

/**
 * Canonical execution guidance for the single Navigate entry. The Skill surface
 * reads its installed references; a commands-only surface reaches the same
 * detail through the CLI it is part of, so it never points at a file it does
 * not deliver. Both surfaces share this one body.
 */
export function renderNavigateExecutionGuidance(surface: "skill" | "command"): string {
  return `## Goal

Translate the user's research request into a legal ResearchSpec action, carry it through the appropriate standalone procedure or graph workflow, and keep the user informed at every human decision boundary. Prefer the lightest mode that provides the lifecycle guarantees the work actually needs.

## When To Use

Use Navigate when the user:

- describes an ordinary literature, manuscript, evidence, review, or patent task, including a bounded one that names no ResearchSpec term;
- asks to prepare or file Chinese software copyright registration (软著, R11) materials;
- describes a vague, broad, or cross-capability research goal;
- asks which ResearchSpec procedure, profile, command, or selector to use;
- wants to start, resume, inspect, verify, explain, export, or finish governed work;
- needs plugin-domain, Zotero Adapter, or alternate-model routing within ResearchSpec.

An explicit bounded procedure can route directly after the same eligibility check and applicable manuscript preparation. An explicit graph selector still requires current instructions before any action.

## Work Loop

For research, patent, or software copyright registration work in an initialized project:

1. Run \`researchspec status --json\`. Compare unfinished \`run_summaries\` with the current task, including declared delivery, blockers, and next inspections. If a related confirmed run is unfinished, follow its current exact selector instructions and pending controls. If the run lists \`required_plugin_domains\`, preview that installation, get separate consent, install, and reread status to resume the same run. A completed historical run does not take over a new task.
2. Otherwise, if continuing ordinary work, compare the matching task note with current materials. If the work needs ${GRAPH_REASONS}, follow the Graph section below. For standalone work, search \`researchspec list procedures --query "<original user request>" --json\` using the original request, including Chinese or mixed language. Compare candidate purposes and declared input/output roles against the task and actual materials; inspect promising cards with \`show procedure:<id> --json\`. If no candidate fits, make at most one focused reformulation. An empty-query error requires meaningful task text. A reported semantic fallback leaves offline candidates usable; propose explicit model preparation only when the user wants it.
3. For standalone work, load \`researchspec instructions procedure:<id> --json\` for the selected eligible procedure. Use actual files or inline material to assess its input needs. For uncertain material or an exchange, optionally add \`--input <materials.yaml>\` as described under Standalone below. If a required material is missing, pause the work that depends on it and ask one focused question; continue independent work with its limits stated.
4. Complete Prepare Manuscript Work below before manuscript production or delegation. Then carry out the selected packet's scholarly work inline or through an eligible worker. Save its declared file outputs as ordinary project files outside \`researchspec/\`, distinguishing usable partial outputs from completed delivery. Connect ordinary materials by their actual purpose; use native interpretation or transformation where a declared Procedure link is absent, and identify any unmet contract.
5. Report the produced paths, evidence and limits, unresolved items, and next step. For graph work, reread status after each CLI mutation. Stop for a fresh human verdict or choice at each pending Gate or Decision.

For an explanation-only request, use the narrowest current read command; it needs no research deliverable. An unrelated request or explicit opt-out uses host-native capabilities.

Candidate-card eligibility describes current workspace and domain selection facts. It leaves research fit, input adequacy and consent for the Agent to assess; successful activation still validates the current package and workspace.

Use the requested deliverable to decide whether to offer the optional Intellectual property materials domain (\`intellectual-property-materials\`). It supplies software copyright registration, patent disclosure, application drafting, Chinese patent filing materials, docket, and research-to-patent. For CNIPA XML ZIP, filing forms, or PCT China national phase materials, consider the standalone Chinese patent filing Procedure. A completed application bundle can supply its source files through the existing application index. Obtain case-specific consent before using a browser. The applicant handles authentication and formal submission. Discover their Procedures using the original request even when the domain is unselected. When a matching card requires selection or profile instructions report \`profile_domain_selection_required\`, preview the exact domain install and obtain explicit consent. Confirm a root run separately after installation. A manuscript mentioning registration or using patent evidence proceeds with the relevant built-in paper capabilities. For a request for both a manuscript and registration materials, handle registration as its own task and case.

Patent search, reading, intelligence, patent-informed paper, and office-action responses are available by default. Confirm jurisdiction and patent type; China is the default jurisdiction. Before a docket run, disclose the default three-round budget, document/CAD/browser prerequisites and optional vault or map projection costs. At each continuation Decision, report remaining issues and the cost of another round; the budget is guidance and the human chooses continuation. After a confirmed continue, use the CLI handoff command to select the preceding round's accepted disclosure_bundle and application_bundle outputs before consuming the next revision node; verify the paths in current instructions. Preserve all earlier versions. Bind patent file indexes to applicable declared roles, and explain any native interpretation needed for ordinary composition. Optional Obsidian writes use an explicitly selected vault; maps read the selected frozen corpus. Preserve patent source categories and evidence limits when combining them with academic research.

${MANUSCRIPT_PREPARATION_GUIDANCE}

## Non-goals

- Do not make human Gate verdicts, branch choices, run confirmations, plugin selections, managed-library authorizations, or alternate-model consent.
- Do not treat catalog prose, this entry, or a reference file as runtime authority.
- Do not create a graph run for ordinary file work merely to continue it. Continuation alone stays standalone with a task note; use a graph only for ${GRAPH_REASONS}.

## Inputs And Outputs

Inputs may include the user's goal, project files, a procedure or profile name, an existing run, or a request for explanation. For workspace actions, discover the current schema \`"2"\` workspace and read structured CLI output. Ask focused questions about unresolved research direction, evidence, delivery or decisions after checking available materials.

For a completed standalone capability, use the single result report defined below. For governed work, report the current CLI-confirmed state and next action. Name internal mode names, procedure IDs, and selectors only when the user needs them to act.

Never claim a run, node, Gate, Decision, handoff, plugin, or managed-library mutation unless the CLI completed it successfully.

## Reference Loading

${surface === "skill"
    ? `Use this main file by default. Read references only at these decision points:

- Read [CLI handbook](references/cli-handbook.md) before constructing a nontrivial or file-based payload, explaining the complete CLI, comparing command options, or troubleshooting selectors, syntax, payload fields, or exit classes.
- Read [ARSU route catalog](references/arsu-routes.md) when a goal is vague or crosses capabilities, when comparing ARSU routes or profile entries, or when prerequisites, boundary outputs, Gates, risk, and cost affect routing.

The references provide detail. The complete mode decision, authority boundaries, confirmation rules, and recovery flow remain here.`
    : `This commands-only entry installs no Skill-relative reference file. Reach the same detail through the CLI at these decision points:

- Run \`researchspec --help\` or \`researchspec <command> --help\` before constructing a nontrivial or file-based payload, explaining the complete CLI, comparing command options, or troubleshooting selectors, syntax, payload fields, or exit classes.
- Run \`researchspec list procedures --query "<original user request>" --json\` and, in a workspace, \`researchspec list profiles --json\` when a goal is vague or crosses capabilities, or when comparing profiles, prerequisites, boundary outputs, Gates, risk, and cost before choosing an entry.

The complete mode decision, authority boundaries, confirmation rules, and recovery flow remain here.`}

## Current Facts

Read the CLI envelope's \`ok\`, \`data\`, \`diagnostics\`, and \`error\` fields. Static procedure discovery works outside a workspace without initializing one. Before activation or any graph action, read \`instructions <selector> --json\` and treat that packet as the executable contract. Use machine-returned IDs, not a directory name, title, route description, or earlier status snapshot.

## Choose The Execution Mode

Before selecting standalone work for a request, check whether a relevant unfinished confirmed run already owns that work. If so, read current \`status --json\` and its exact selector instructions and resume through its pending controls. A completed historical run stays closed and never takes precedence over a new independent task.

### Standalone

Choose standalone when the request can proceed through ordinary project files without ${GRAPH_REASONS}. Continuation alone stays standalone with a task note.

Use the work loop above; do not ask the user to name a procedure first. If two different searches find no suitable candidate, use host-native capabilities and say the work is outside a governed ResearchSpec run. Read package resources only when the selected packet requires them.

When the request needs several standalone procedures, pass explicit ordinary project-relative paths outside \`researchspec/\` and explain how their contents serve the next task. Use declared roles when they fit. Where no declared link exists, inspect the material and use native interpretation or transformation as needed, preserving evidence limits and identifying unmet Procedure contracts. Ordinary composition creates no run, handoff, or hidden activation state.

Use optional material inspection when inputs are uncertain, files are exchanged, or recovery needs a current file check. \`instructions procedure:<id> --input <materials.yaml> --json\` carries input bindings and planned output locations in the packet. \`check procedure:<id> --input <materials.yaml> --json\` observes actual inputs and returned output files. The payload has optional \`inputs\` and \`outputs\` arrays: inputs use \`{role,path}\` or \`{role,value}\`, outputs use \`{role,path}\`. Omitted arrays are uninspected; an empty array reports declared omissions. Load instructions without a payload for simple work. Findings describe explicit role/path facts, not semantic adequacy or execution permission; static inspection never runs package scripts. For a Procedure without manifest roles, use its content and actual materials to assess what is needed. Graph source policies do not create standalone producer lineage.

On completion, give one user-facing standalone result report: outcome and every produced ordinary file path; evidence and its limits; unresolved items; and the next step. Show internal mode names, procedure IDs, or selectors only when the user must act on them. A standalone finding is working evidence, never a completed run, node, Gate, or Decision.

For sustained ordinary research work, only the main Agent maintains \`work/researchspec-notes/<task-id>.md\` outside \`researchspec/\`; delegated workers return outputs for the main Agent to validate before it updates the note. Record the user's goal and confirmed delivery and review preferences; inputs and produced files with their purpose; completed substantive work and evidence limits; unresolved choices, open questions and the next step; and any related run selector. Update the note when a stage output is reached, the work is blocked, or a work session ends. A one-shot exchange with no continuing deliverable creates no note.

To resume ordinary work, read the related note and check its recorded materials and outputs against current project files. Never choose a task by note modification order:

| What current materials show | Response |
| --- | --- |
| Several plausible notes, with no way to identify the task | Ask one focused question naming the candidate tasks. |
| A difference changes task identity, required inputs, or the next step, and the materials cannot settle it | Name the affected material and ask one focused question; do not continue the dependent work. |
| A difference leaves task identity, required inputs, and the next step intact | Report the difference and continue without requesting confirmation. |

Apply unfinished-run precedence before continuing a related task; a completed historical run does not block a new standalone task.

A note never authorizes a run, node, Gate, Decision, handoff, or transition claim; report workflow state only from current CLI output. If ${GRAPH_REASONS} become necessary mid-task, follow the existing graph entry and confirmation rules. Passing declared ordinary file outputs to another standalone procedure does not itself require graph scheduling.

Use \`researchspec-propose\` for an adaptable contract change, \`researchspec-verify\` for evidence-backed checking, and \`researchspec-decide\` only to prepare or record an already authorized governance action through its exact packet.

### Graph

Choose a graph profile when the work needs ${GRAPH_REASONS}. Continuation alone stays standalone with a task note; ordinary declared file chaining alone does not require a graph.

For a new root run:

1. Read \`status --json\`, then identify candidate routes. For vague or cross-capability goals, compare candidate routes before choosing a profile.
2. Run \`instructions profile:<profile-id> --json\`. Use only entries returned as executable by that profile.
3. Present one exact entry summary: entry ID and node, stable-spec prerequisites, required handoff roles and material paths, boundary output roles, formal Gates, Decisions, source policy, risk, and cost.
4. Ask for fresh confirmation of that entry and its frozen graph. Confirmation authorizes one root run; it does not decide Gates, Decisions, plugins, managed-library effects, or alternate-model use.
5. After confirmation, construct the Start payload from the returned \`start_input\` fields and run \`researchspec start profile:<profile-id> --input <file> --json\`.
6. Reread status and continue from its current frontier.

For an active workspace, resume from exactly one status collection:

| Status collection | Next action |
| --- | --- |
| \`frontier\` | Read \`instructions node:<run>/<node> --json\`, apply manuscript preparation where relevant, activate its graph procedure packet, produce declared outputs, then submit with \`advance node:<run>/<node>\`. |
| \`pending_subgraph_starts\` | Start the exact returned child-profile node selector. Parent authorization covers the declared child start; do not ask for another root-run confirmation. |
| \`pending_gates\` | Read \`instructions gate:<run>/<node> --json\`, verify evidence, present a recommendation, obtain this Gate's human verdict, then call \`decide\`. |
| \`pending_decisions\` | Read \`instructions decision:<run>/<node> --json\`, present allowed choices and consequences, obtain this Decision's human choice, then call \`decide\`. |

After every mutation, rerun \`status --json\`. Never predict the successor from prose or silently combine Gate confirmation, Decision choice, and node Advance.

## Interactive Review Workspace

For example, ask “要在浏览器中逐段批注，还是直接在对话里审阅？” For a browser session ask “只在本机打开，还是允许同一可信局域网的设备访问？局域网使用未加密的 HTTP，持链接者可查看并提交。” Wait for each applicable choice.

Apply the review choice in Prepare Manuscript Work in standalone and graph tasks. Current procedure packets, profile, node, Gate or Decision instructions may include \`review_workspace\`; this advertises an available surface, not the user's selection. Once browser review is selected, follow its \`adapter\` and \`descriptor_schema\`: the generic \`review-workspace.v2\` page, or the independent \`revision-master-review-workspace.v1\` workbench. For native manuscript work without a hint, use the packaged generic page and annotation-intake protocol below. The user may always continue in chat instead, and browser availability is never a workflow prerequisite.

**Generic \`review-workspace.v2\`** (annotation-intake and paper-humanizer, including verified candidate comparison and article revision):

1. Capture an exact frozen copy of the entry and relevant included source files and local images outside \`researchspec/\`. Prepare and retain one \`workspace.json\` with a static selectable document, source manifest, and original Agent items. Ordinary revision uses \`captureReviewSources\`, \`prepareReviewDocument({workRoot, frozen, format})\` for Markdown, text, QMD, HTML, DOCX, PDF or LaTeX (including projects), or a separately approved host render, and \`assembleReviewWorkspace\` with adapter \`annotation-intake\`; use \`annotationCandidateReviewWorkspaceV2\` when an actual annotation candidate exists, or no Agent items for pure user comments. Supply display locations against the rendered blocks while retaining original evidence targets. For bilingual review, freeze both texts and use \`pairReviewDocuments\` with verified ordered passage groups and language tags. Ask about missing translations or uncertain alignment. Both sides take independent comments. For a verified paper-humanizer candidate, capture this round's base and candidate together and pair corresponding blocks in source order; use a visible raw-source fallback if they cannot be paired reliably. Use the bundled Markdown renderer or host Quarto/LaTeX tools. Ask separately before every render that can run project scripts, filters, or computation; run an approved render in a temporary copy. Show original source for unreliable conversion regions.
2. After asking for network scope for this launch, use \`startReviewSession({projectRoot, workspacePath, assetPath, scope, address})\` from \`researchspec/review-workspace\`, using the retained \`workspace.json\` and the returned \`asset_path\` when present or the packaged \`review-workspace/index.html\`. Give the user \`session.url\`, \`session.resultPath\`, and \`session.historyDir\`; no manual JSON import is needed. The page keeps only browser-local drafts. An explicit submit posts a complete revisioned \`review-workspace-result.v2\` to the service, which validates the retained workspace and writes \`result.json\` beside \`workspace.json\` plus immutable \`results/<submission-id>.json\`. The offline page and its explicit backup download remain available; a failure never switches to download automatically. Existing v1 drafts use \`review-workspace/v1.html\` and v1 results stay under their old contract.
3. When waiting, call \`session.waitForResult({after?, timeoutMs?, signal?})\`; the default timeout is ten minutes. It sees already committed submissions in the current service and can be cancelled. After a restart, read retained files directly. Validate the receipt's immutable \`history_path\` against the retained workspace rather than trusting mutable \`result.json\`; waiting never applies feedback. Close the returned session when review is complete.
4. This protocol is frozen as a whole: compare every captured file with current source before applying feedback. If anything changed, show the differences and affected comments and ask how to proceed; if unchanged, locate comments by quote and context, asking when source placement is ambiguous. Translate accepted intent back into the owning annotation intake or paper-humanizer plan, then prepare a new workspace identity with no processed comments. Never treat browser state as semantic or workflow truth.

**\`revision-master-review-workspace.v1\`** (review-response four handoffs: coverage mapping, whole workboard, current strategy, round revision/response):

1. Read the returned \`guide_path\` (\`workbench/README.md\`) and run the returned \`tool_path\` (\`workbench/review_workbench.py\`) \`project\` command against the task-local \`revision-master.db\` with the exact graph context and a capture manifest. Capture the referenced source files outside \`researchspec/\` and retain the trusted snapshot separately. Preparation is read-only: never initialize, migrate, or repair the database, and never read another task.
2. Ask for network scope for this launch and start the selected session with the retained \`workspace.json\` and the original package \`asset_path\` (\`review-workspace/revision-master.html\`) as \`assetPath\`, then give the user the URL and fixed result and history paths. No manual import is needed. The preparation API's embedded \`htmlPath\` is only the offline fallback. The workspace, snapshot, result, history, and session state stay in the owning task directory. The page defaults to the selected object's related manuscript excerpts and lists every related location, with the complete frozen originals reachable by directory. Its explicit backup download and offline HTML remain available; failed submission never downloads automatically.
3. Review one stage. Internal confirmation is explicit and scoped: coverage binds the complete mapping, board binds the whole candidate board, and strategy binds the current strategy candidate with its dependencies; a round seen marker is separate. Browsing, filtering, exporting, or marking seen never implies confirmation, and a substantive unresolved item keeps its scope pending.
4. Wait when useful, then validate the receipt's immutable \`history_path\` (or a retained file after restart) as \`revision-master-review-result.v1\` against the retained snapshot, and run \`check\` to recompute each scope's current dependencies. Accept only scopes whose dependencies and captured material are unchanged; apply accepted feedback through the package-local \`accept\` path so the successful processing receipt commits with its semantic write, recheck the remaining affected scopes, and regenerate the derived views. A removal never reverses an applied effect, and an interrupted manuscript write is reconciled against actual files, logs, and receipts before retry.

Set SCOPE to local or lan from this launch’s answer. The installed instructions provide the real session tool as \`review_workspace.session_tool_path\`. It can replace the API session with \`node <session_tool_path> --project-root ROOT --workspace WORKSPACE_JSON --asset HTML --scope SCOPE [--address PRIVATE_IPV4] [--wait]\`. \`--wait\` prints successful receipt events but leaves the service running; the main Agent decides when to close it. Reopening the same snapshot reuses the \`review-session.json\` port. Changing the host changes the browser origin and isolates drafts; report an occupied port and retain that origin instead of selecting another port.

For either protocol, before any formal action, reread the exact current selector instructions, present the recommendation, obtain the required human confirmation, and call the existing CLI command. The receiving service writes only review result files; it never edits manuscript, captures, SQLite, handoff, or workflow state. A workspace export never approves a Gate, chooses a Decision, advances a node, edits a handoff, or commits manuscript/SQLite bytes; formal Gate verdicts and Decision choices stay in dialogue.

If the page cannot be opened, a port is unavailable, or the user prefers conversation, render the same items in chat and preserve the same result fields and confirmation boundary. Do not make browser availability a workflow prerequisite.

## Native

If no eligible procedure or graph entry fits, use the host Agent's native capabilities and state that the work is outside a governed ResearchSpec run. Do not invent a procedure, profile, selector, or workflow record.

## Native Procedure Delegation

The activation packet's \`delegation\` field is advice, not workflow authority. Use only the exact recommended role:

- Delegate an eligible \`researchspec-reviewer\` packet by default when the host profile is available and its effective model is inherited or separately authorized. A Reviewer starts from a fresh context, may write only the declared review outputs, and must not modify the material it evaluates.
- Delegate an eligible \`researchspec-executor\` packet only when context isolation helps or when independent frontier nodes have disjoint outputs and can run in parallel. Keep simple work inline.
- Never delegate a packet whose recommendation is null. Keep \`mixed\`, \`script\`, reference-only, and coordinator work in the parent.

Complete applicable manuscript preparation before dispatching at most one worker per independent packet. Give it the packet unchanged, with necessary confirmed requirements already supplied through its material bindings or resolved inputs; otherwise keep the task inline. Workers never call ResearchSpec mutation commands, ask the user, prepare browser sessions, choose a model or cost, make a Gate or Decision, or delegate another agent. If input, authority, or an allowed tool is missing, the worker stops and returns the blocker to Navigate.

Require this brief from every worker:

\`\`\`text
status: completed | blocked
procedure: <id>@<content_sha256>
outputs: <role -> path>
checks: <checks performed>
blocker: <none or action required from Navigate>
\`\`\`

Validate the returned Procedure identity, paths, declared outputs, evidence and limits in the parent, using optional material inspection when file facts are uncertain. Check inline work against the same delivery expectations. For graph work, Navigate then uses the existing owning CLI validation and serializes workflow mutations even when semantic workers ran in parallel. The brief itself never completes a node, run, Gate, Decision, or consent action.

A profile with no documented inheritance, an unknown effective model, or an alternate model requires the existing current run/node disclosure of exact model, content category, and cost before dispatch. Without that consent, execute inline. Never persist consent or configure the model through ResearchSpec.

## Explain, Export, And Finish

- To explain current work, read status and the narrowest matching \`show\` or \`instructions\` selector. Separate known file facts from interpretation and unknowns.
- To inspect or export an owner, use the relevant read command or \`pack run:<id>\` / \`pack change:<id>\`; ordinary boundary deliverables remain project files outside \`researchspec/\`.
- To verify, activate the exact Verify procedure or run the narrowest static \`check\` target. Verification recommendations do not mutate controls.
- To finish governed work, satisfy the current packet, record every separately confirmed control, advance the owning node, and reread status until the selected run is complete. Archive only when the user requests the corresponding archive transaction.

## Human Consent Boundaries

Keep these confirmations separate and current:

- one root-run confirmation for the exact profile entry summary;
- one confirmation for each formal Gate verdict, Decision choice, or failed-Gate override;
- plugin installation consent for explicit domain IDs after an exact preview;
- managed-library authorization bound to the current run, route, collection, candidates, effects, and time window;
- alternate-model confirmation naming the host-available model, disclosed content category, and cost for the current run/node.

When the selected capability could benefit from optional plugin assistance, suggest no more than three relevant domains in one batch and preview the exact install before seeking consent separate from run confirmation. Declining, failing, or leaving that assistance unselected must leave the selected capability, selector, frontier, and workflow authority unchanged. Alternate-model work uses only a host-native subagent; never configure or call a model service, persist model consent, or carry consent into another node, branch, round, child, or run.

${renderLiteratureSourcePolicyProjection()}

## LLM And CLI Responsibilities

The Agent must interpret intent, compare semantic routes, summarize entry contracts, perform scholarly judgment through the selected producer, explain evidence, prepare recommendations, and ask the user for decisions.

The ResearchSpec CLI must validate payloads and selectors; render current instructions; create runs; validate outputs; mutate nodes, handoffs, Gates, Decisions, changes, plugins, and archives; calculate the frontier; and return structured diagnostics. Do not hand-edit CLI-owned workflow state or manually reproduce renderer-owned JSON/YAML/Markdown.

## Forbidden

**Never:**

- edit \`run.yaml\`, frozen \`graph.yaml\`, node instance state, or formal Gate/Decision records directly;
- start a run before the user confirms the exact profile entry summary;
- infer current availability, completion, or a successor from route prose or stale output;
- activate an unselected or hash-invalid plugin procedure;
- treat Adapter readiness, an empty library result, or a skipped Adapter as evidence that no relevant literature exists;
- upload private material, install dependencies, configure credentials, or contact an external service unless the selected procedure and host policy explicitly authorize it;
- silently change source policy, procedure, profile entry, execution mode, or deliverable scope.

## Failure Recovery

- Exit 1: report the current workspace or domain blocker and its owning file; do not invent a repair.
- Exit 2: reread help or ${surface === "skill" ? "the installed CLI handbook" : "the relevant CLI command help"}, correct the selector, option, or input, and retry only the corrected request.
- Exit 3: preserve current bytes, reread the owning file and status, then retry only if the user's intent still applies.
- Exit 4: stop and report the reproducible command and structured error.
- Ineligible node: report the returned unmet prerequisites; do not activate its procedure packet.
- Unavailable plugin or Adapter: keep the core route unchanged and disclose the lost assistance or coverage. Pause only when the selected source policy is library-bound.
- Invalid alternate-model result or unavailable dispatch: leave the frontier unchanged and disclose single-model execution.
- Ambiguous human choice: ask one focused question before any mutation.

## Example Flows

Broad request: read status if a workspace exists, compare candidate routes, inspect the selected profile, present its exact entry summary, obtain confirmation, start once, and continue from the returned frontier.

Bounded request: search procedures, inspect and activate one standalone packet, write the requested ordinary deliverable, and return its path without creating workflow state.

Near miss: if the user asks only how a command works, use compact help${surface === "skill" ? " and the installed CLI handbook" : ""}. Do not start a run. If the user later requests a mutation, return to status and exact selector instructions first.

## Success Criteria

Navigation is complete when the request has a justified mode and owner, every executed action came from current structured instructions, all required human decisions were separately confirmed, semantic outputs are named by path, and the final status or standalone result is reported without invented state.`;
}
