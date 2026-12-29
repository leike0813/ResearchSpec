import path from "node:path";

import { fileExists } from "../utils/fs.js";
import { SHARED_SKILL_ROOT, type SkillDestination, type SkillDestinations } from "./skill-delivery.js";

export type CommandFormat =
  | "description"
  | "description-arguments"
  | "named"
  | "cursor"
  | "codebuddy"
  | "costrict"
  | "trae"
  | "plain-heading"
  | "plain"
  | "toml"
  | "claude"
  | "continue";

export type ToolId = typeof TOOL_IDS[number];
export type DeliveryMode = "skills" | "commands" | "both";
export type AgentProfileFormat = "frontmatter" | "toml";

export interface PromptGuardDefinition {
  path: string;
  format: "groups" | "events" | "cursor" | "kiro" | "antigravity" | "copilot" | "script" | "opencode" | "kilo" | "pi" | "omp";
  protocol: string;
  event: string;
  subagentEvent?: string;
  documentation: string;
  checked_on: string;
  limitation: string;
  alternatePath?: string;
  additionalContextLimit?: number;
}

export interface ProjectEntryDefinition {
  mechanism: "region" | "file" | "discovery";
  path?: string;
  format?: "markdown" | "mdc";
  frontmatter?: string;
  documentation?: string;
  checked_on?: string;
  limitation: string;
}

export interface AgentProfileToolDefinition {
  dir: string;
  suffix: string;
  format: AgentProfileFormat;
  mode?: { key: string; value: string };
  inheritModel?: boolean;
  omitName?: boolean;
  nameKey?: string;
  permissions?: {
    allowKey?: string;
    allow?: readonly string[];
    denyKey?: string;
    deny?: readonly string[];
    mapKey?: string;
    map?: Readonly<Record<string, string>>;
    tomlAllowKey?: string;
    tomlDenyKey?: string;
  };
  extra?: Readonly<Record<string, string | boolean>>;
  csvTools?: boolean;
  descriptionStyle?: "json";
  promptRef?: { dir: string; key: string };
}

export interface ToolDefinition {
  id: ToolId;
  name: string;
  /** Project-relative integration root. */
  skillsDir: string;
  /** Former manifest owner root. Never scan for untracked files. */
  retiredSkillRoot?: string;
  /** Former project roots whose known ResearchSpec files may be migrated. */
  legacySkillsDirs?: readonly string[];
  /** Existing files/directories that indicate the tool is configured. */
  detectionPaths?: readonly string[];
  setupNote?: string;
  entry: ProjectEntryDefinition;
  promptGuard?: PromptGuardDefinition;
  agentProfile?: AgentProfileToolDefinition;
  /** Historical destination only, never rendered for new installations. */
  retiredAgentProfile?: Pick<AgentProfileToolDefinition, "dir" | "suffix" | "promptRef">;
  command?: {
    scope: "project";
    format: CommandFormat;
    path(commandId: string, projectRoot: string): string;
    legacyPath?(commandId: string, projectRoot: string): string;
    replaceColon?: boolean;
    injectArguments?: boolean;
  };
}

export const TOOL_IDS = [
  "amazon-q", "antigravity", "auggie", "bob", "claude", "cline", "codeartsagent", "codex",
  "devin", "forgecode", "codebuddy", "continue", "costrict", "crush", "cursor", "factory",
  "gemini", "github-copilot", "hermes", "iflow", "junie", "kilocode", "kimi", "kiro", "lingma",
  "vibe", "oh-my-pi", "opencode", "pi", "qoder", "qwen", "rovodev", "roocode",
  "trae", "zcode", "minimax-code", "command-code", "amp", "agents",
] as const;

export const TOOL_ID_ALIASES: Readonly<Record<string, ToolId>> = { windsurf: "devin" };

const RETIRED_PROFILES: Partial<Record<ToolId, ToolDefinition["retiredAgentProfile"]>> = {
  codeartsagent: { dir: ".codeartsdoer/agents", suffix: ".md" },
  codex: { dir: ".codex/agents", suffix: ".toml" },
  forgecode: { dir: ".forge/agents", suffix: ".md" },
  cursor: { dir: ".cursor/agents", suffix: ".md" },
  iflow: { dir: ".iflow/agents", suffix: ".md" },
  kiro: { dir: ".kiro/agents", suffix: ".md" },
  rovodev: { dir: ".rovodev/subagents", suffix: ".md" },
};

const fileTools = ["Read", "Grep", "Glob", "Write", "Edit"] as const;
const claudeTools = [...fileTools, "WebFetch", "WebSearch"];
const localTools = ["read", "grep", "glob", "write", "edit"];
const restricted = { allowKey: "tools", allow: claudeTools, denyKey: "disallowedTools", deny: ["Bash", "AskUserQuestion", "Task"] };
const openCodePermissions = { mapKey: "permission", map: { "*": "deny", read: "allow", grep: "allow", glob: "allow", edit: "allow", webfetch: "allow" } };

function markdownRole(dir: string, allow: readonly string[], overrides: Partial<AgentProfileToolDefinition> = {}): AgentProfileToolDefinition {
  return { dir, suffix: ".md", format: "frontmatter", permissions: { allowKey: "tools", allow }, ...overrides };
}

const AGENT_PROFILES = {
  antigravity: markdownRole(".agents/agents", ["read_file", "edit_file", "write_file"], { extra: { mainAgent: false } }),
  auggie: markdownRole(".augment/agents", ["read", "grep", "find", "ls", "web-fetch", "write", "edit"]),
  claude: markdownRole(".claude/agents", claudeTools, { inheritModel: true, permissions: restricted }),
  codebuddy: markdownRole(".codebuddy/agents", claudeTools, { descriptionStyle: "json", permissions: restricted }),
  devin: markdownRole(".devin/agents", localTools),
  costrict: markdownRole(".costrict/agents", fileTools, { descriptionStyle: "json" }),
  factory: markdownRole(".factory/droids", ["Read", "Grep", "Glob", "Create", "Edit", "ApplyPatch"]),
  gemini: markdownRole(".gemini/agents", ["read_file", "grep_search", "glob", "write_file", "replace"]),
  "github-copilot": markdownRole(".github/agents", ["read", "search", "edit", "web"], { suffix: ".agent.md" }),
  junie: markdownRole(".junie/agents", [...fileTools, "WebSearch"]),
  kilocode: { dir: ".kilo/agents", suffix: ".md", format: "frontmatter", mode: { key: "mode", value: "subagent" }, permissions: openCodePermissions },
  kimi: markdownRole(".kimi-code/agents", fileTools),
  lingma: markdownRole(".lingma/agents", fileTools, { csvTools: true }),
  vibe: { dir: ".vibe/agents", suffix: ".toml", format: "toml", nameKey: "display_name", mode: { key: "agent_type", value: "subagent" }, promptRef: { dir: ".vibe/prompts", key: "system_prompt_id" }, permissions: { tomlAllowKey: "enabled_tools", allow: ["read_file", "grep", "write_file", "edit"], tomlDenyKey: "disabled_tools", deny: ["bash", "task"] } },
  "oh-my-pi": markdownRole(".omp/agents", localTools),
  opencode: { dir: ".opencode/agents", suffix: ".md", format: "frontmatter", omitName: true, mode: { key: "mode", value: "subagent" }, permissions: openCodePermissions },
  qoder: markdownRole(".qoder/agents", fileTools, { csvTools: true }),
  qwen: markdownRole(".qwen/agents", claudeTools, { permissions: restricted }),
  trae: markdownRole(".trae/agents", claudeTools, { csvTools: true }),
  "command-code": markdownRole(".commandcode/agents", ["read_file", "read_directory", "grep", "edit_file", "write_file", "web_search"]),
} satisfies Partial<Record<ToolId, AgentProfileToolDefinition>>;

export type AgentProfileToolId = keyof typeof AGENT_PROFILES;

const projectCommand = (relative: string) => (id: string, root: string) => path.join(root, relative.replace("<id>", id));

const ENTRY_CHECKED_ON = "2026-09-26";
const DOCUMENTED_ENTRIES: Partial<Record<ToolId, ProjectEntryDefinition>> = {
  "minimax-code": { mechanism: "region", path: "AGENTS.md", format: "markdown", documentation: "https://github.com/MiniMax-AI/minimax-code/blob/83d6ef8/packages/local-runtime-v2/src/service/turn-system/agent-host/preparation/static-prompt-reader.ts", checked_on: "2026-12-29", limitation: "MiniMax Code CLI prefers a nonempty CLAUDE.md at the same level. Project instructions are bounded to 32 KiB." },
  "amp": { mechanism: "region", path: "AGENTS.md", format: "markdown", documentation: "https://ampcode.com/docs/customize/agents-md", checked_on: "2026-12-29", limitation: "Creating AGENTS.md can shadow AGENT.md or CLAUDE.md." },
  "kimi": { mechanism: "region", path: ".kimi-code/AGENTS.md", format: "markdown", documentation: "https://github.com/MoonshotAI/kimi-code/blob/main/docs/en/customization/agents.md", checked_on: "2026-12-29", limitation: "Kimi CLI may also load AGENTS.md in the same project." },
  "qwen": { mechanism: "region", path: "QWEN.md", format: "markdown", documentation: "https://qwenlm.github.io/qwen-code-docs/en/users/features/memory/", checked_on: "2026-12-29", limitation: "CLI trust and context.fileName affect discovery. AGENTS.md can also apply." },
  "kiro": { mechanism: "file", path: ".kiro/steering/researchspec.md", format: "markdown", frontmatter: "inclusion: always", documentation: "https://kiro.dev/docs/steering/", checked_on: "2026-12-29", limitation: "Coordinator steering only. Custom agents need an explicit resource." },
  "auggie": { mechanism: "file", path: ".augment/rules/researchspec.md", format: "markdown", frontmatter: "type: always_apply", documentation: "https://docs.augmentcode.com/cli/rules", checked_on: "2026-12-29", limitation: "Auggie loads rules from the workspace root." },
  "devin": { mechanism: "file", path: ".devin/rules/researchspec.md", format: "markdown", frontmatter: "trigger: always_on", documentation: "https://docs.devin.ai/cli/extensibility/rules", checked_on: "2026-12-29", limitation: "Devin CLI can also load legacy Windsurf rules." },
  codex: { mechanism: "region", path: "AGENTS.md", format: "markdown", documentation: "https://learn.chatgpt.com/docs/agent-configuration/agents-md", checked_on: ENTRY_CHECKED_ON, limitation: "A nonempty root AGENTS.override.md can shadow AGENTS.md." },
  opencode: { mechanism: "region", path: "AGENTS.md", format: "markdown", documentation: "https://opencode.ai/docs/rules/", checked_on: ENTRY_CHECKED_ON, limitation: "Creating AGENTS.md can suppress an existing CLAUDE.md fallback." },
  gemini: { mechanism: "region", path: "GEMINI.md", format: "markdown", documentation: "https://geminicli.com/docs/cli/gemini-md/", checked_on: ENTRY_CHECKED_ON, limitation: "Host settings can change context-file discovery." },
  claude: { mechanism: "file", path: ".claude/rules/researchspec.md", format: "markdown", documentation: "https://code.claude.com/docs/en/memory", checked_on: ENTRY_CHECKED_ON, limitation: "Project rules can be disabled by host settings." },
  cursor: { mechanism: "file", path: ".cursor/rules/researchspec.mdc", format: "mdc", frontmatter: "alwaysApply: true", documentation: "https://cursor.com/docs/rules", checked_on: ENTRY_CHECKED_ON, limitation: "Always Apply configures rule inclusion; actual invocation still needs host verification." },
  "github-copilot": { mechanism: "region", path: ".github/copilot-instructions.md", format: "markdown", documentation: "https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions", checked_on: ENTRY_CHECKED_ON, limitation: "File-pattern rules alone cannot guarantee context before a file is opened." },
};

const DISCOVERY_ENTRY: ProjectEntryDefinition = {
  mechanism: "discovery",
  limitation: "Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery.",
};

const GUARD_CHECKED_ON = "2026-10-06";
const GUARD_DEFINITIONS: Partial<Record<ToolId, PromptGuardDefinition>> = {
  bob: { ...guard(".bob/settings.json", "groups", "plain", "UserPromptSubmit", "https://bob.ibm.com/docs/shell/configuration/lifecycle-hooks", "Workspace hooks run only in trusted folders; stdout from UserPromptSubmit is injected as context."), checked_on: "2026-12-29" },
  claude: guard(".claude/settings.json", "groups", "context", "UserPromptSubmit", "https://code.claude.com/docs/en/hooks", "Project hooks require host trust and review.", "SubagentStart"),
  codex: { ...guard(".codex/hooks.json", "groups", "context", "UserPromptSubmit", "https://learn.chatgpt.com/docs/hooks", "Requires features.hooks, project trust and hook review; context is delivered as developer instructions.", "SubagentStart"), additionalContextLimit: 5000 },
  qwen: guard(".qwen/settings.json", "groups", "context", "UserPromptSubmit", "https://qwenlm.github.io/qwen-code-docs/en/users/features/hooks/", "Requires a trusted project and enabled hooks.", "SubagentStart"),
  qoder: guard(".qoder/settings.json", "groups", "context", "UserPromptSubmit", "https://docs.qoder.com/cli/hooks", "Requires host hook review; IDE and CLI support prompt and subagent context.", "SubagentStart"),
  codebuddy: guard(".codebuddy/settings.json", "groups", "context", "UserPromptSubmit", "https://www.codebuddy.ai/docs/cli/hooks", "Requires CodeBuddy Code 1.16+ and /hooks review; settings are snapshotted at startup."),
  trae: guard(".trae/hooks.json", "groups", "context", "UserPromptSubmit", "https://docs.trae.cn/ide_hook-configuration-reference", "Enable project hooks in Settings > Hooks; Claude hook imports can cause duplicate reminders."),
  gemini: guard(".gemini/settings.json", "groups", "gemini", "BeforeAgent", "https://geminicli.com/docs/hooks/reference/", "Requires project trust and command fingerprint approval."),
  factory: { ...guard(".factory/hooks.json", "events", "plain", "UserPromptSubmit", "https://docs.factory.com/harness/hooks", "Requires enabled project hooks; managed-only settings can suppress them."), alternatePath: ".factory/settings.json" },
  cursor: guard(".cursor/hooks.json", "cursor", "cursor", "beforeSubmitPrompt", "https://cursor.com/docs/hooks", "beforeSubmitPrompt documents only continue/user_message; additional_context is an undocumented interface verified by Ponytail for Cursor 3.20.17 on Windows, while other versions remain unverified. Requires project trust."),
  devin: { ...guard(".devin/hooks.v1.json", "events", "context", "UserPromptSubmit", "https://docs.devin.ai/cli/extensibility/hooks/overview.md", "Devin CLI project hooks require workspace trust and hook review; hookSpecificOutput.additionalContext injects per-turn context."), alternatePath: ".devin/config.json", checked_on: "2026-12-29" },
  cline: guard(".clinerules/hooks/UserPromptSubmit", "script", "cline", "UserPromptSubmit", "https://github.com/cline/cline/blob/main/.clinerules/hooks/README.md", "VS Code Cline on POSIX only; enable hooks in Cline settings. CLI and Windows are not verified."),
  kiro: guard(".kiro/hooks/researchspec-paper-humanizer.json", "kiro", "plain", "UserPromptSubmit", "https://kiro.dev/docs/cli/v3/migration-guide/", "Targets Kiro CLI 3 standalone hooks; legacy agent and IDE formats remain unverified."),
  "github-copilot": guard(".github/hooks/researchspec-paper-humanizer.json", "copilot", "copilot-transform", "userPromptTransformed", "https://docs.github.com/en/copilot/reference/hooks-reference", "Targets Copilot CLI; VS Code Local prompt submission cannot inject this context. The general-purpose agent does not emit subagentStart.", "subagentStart"),
  junie: guard(".junie/config.json", "groups", "junie", "UserPromptSubmit", "https://junie.jetbrains.com/docs/junie-cli-hooks.html", "Requires Junie CLI EAP TUI and explicit --config-location .junie/config.json; project hooks are otherwise ignored."),
  antigravity: guard(".agents/hooks.json", "antigravity", "antigravity", "PreInvocation", "https://antigravity.google/docs/hooks", "Requires workspace trust; injects ephemeral system context before every model call."),
  opencode: guard(".opencode/plugins/researchspec-paper-humanizer.mjs", "opencode", "", "experimental.chat.system.transform", "https://opencode.ai/docs/plugins/", "Uses the experimental system transform API; restart or reload the host after changes."),
  kilocode: guard(".kilo/plugin/researchspec-paper-humanizer.mjs", "kilo", "", "experimental.chat.system.transform", "https://kilo.ai/docs/automate/extending/plugins", "Targets Kilo CLI native plugins, not the VS Code extension; experimental system transform API."),
  pi: guard(".pi/extensions/researchspec-paper-humanizer.mjs", "pi", "", "before_agent_start", "https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/extensions.md", "Requires trusted project extensions; reload extensions after changes."),
  "oh-my-pi": guard(".omp/hooks/pre/researchspec-paper-humanizer.mjs", "omp", "", "before_agent_start", "https://github.com/can1357/oh-my-pi/blob/main/docs/extensions.md", "Requires project extension discovery; reload after changes. System prompt is an array."),
};

function guard(path: string, format: PromptGuardDefinition["format"], protocol: string, event: string, documentation: string, limitation: string, subagentEvent?: string): PromptGuardDefinition {
  return { path, format, protocol, event, documentation, checked_on: GUARD_CHECKED_ON, limitation, ...(subagentEvent ? { subagentEvent } : {}) };
}

export const TOOLS: readonly ToolDefinition[] = [
  tool("amazon-q", "Amazon Q Developer", ".amazonq", ".amazonq/prompts/researchspec-<id>.md", "description", {
    setupNote: "Amazon Q CLI Skill discovery is unverified. Consider Kiro for CLI use. Your Amazon Q selection is preserved.",
  }),
  tool("antigravity", "Antigravity", ".agent", ".agents/workflows/researchspec-<id>.md", "description", {
    legacyCommand: ".agent/workflows/researchspec-<id>.md", detectionPaths: [".agent", ".agents/workflows"],
  }),
  tool("auggie", "Auggie (Augment CLI)", ".augment", ".augment/commands/researchspec-<id>.md", "description-arguments"),
  tool("bob", "Bob Shell", ".bob", ".bob/commands/researchspec-<id>.md", "description-arguments", { replaceColon: true }),
  tool("claude", "Claude Code", ".claude", ".claude/commands/researchspec/<id>.md", "claude"),
  tool("cline", "Cline", ".cline", ".clinerules/workflows/researchspec-<id>.md", "plain-heading"),
  skillsOnly("codeartsagent", "CodeArts", ".codeartsdoer"),
  skillsOnly("codex", "Codex", ".agents", { legacySkillsDirs: [".codex"], detectionPaths: [".codex"] }),
  tool("devin", "Devin CLI and Desktop (formerly Windsurf)", ".devin", ".devin/workflows/researchspec-<id>.md", "named", { legacySkillsDirs: [".windsurf"], detectionPaths: [".devin", ".windsurf"] }),
  skillsOnly("forgecode", "ForgeCode", ".forge"),
  tool("codebuddy", "CodeBuddy Code (CLI)", ".codebuddy", ".codebuddy/commands/researchspec/<id>.md", "codebuddy"),
  tool("continue", "Continue", ".continue", ".continue/prompts/researchspec-<id>.prompt", "continue"),
  tool("costrict", "CoStrict", ".cospec", ".cospec/researchspec/commands/researchspec-<id>.md", "costrict", {
    detectionPaths: [".cospec", ".costrict"],
    setupNote: "CoStrict CSC uses .costrict. Discovery of the .cospec Skill and command layout in CSC is unverified.",
  }),
  tool("crush", "Crush", ".crush", ".crush/commands/researchspec/<id>.md", "named"),
  tool("cursor", "Cursor", ".cursor", ".cursor/commands/researchspec-<id>.md", "cursor"),
  tool("factory", "Factory Droid", ".factory", ".factory/commands/researchspec-<id>.md", "description-arguments"),
  tool("gemini", "Gemini CLI", ".gemini", ".gemini/commands/researchspec/<id>.toml", "toml"),
  tool("github-copilot", "GitHub Copilot", ".github", ".github/prompts/researchspec-<id>.prompt.md", "description", {
    detectionPaths: [
      ".github/copilot-instructions.md", ".github/instructions", ".github/workflows/copilot-setup-steps.yml",
      ".github/prompts", ".github/agents", ".github/skills", ".github/.mcp.json",
    ],
  }),
  skillsOnly("hermes", "Hermes Agent", ".hermes", { detectionPaths: [".hermes", "HERMES.md", ".hermes.md"] }),
  tool("iflow", "iFlow", ".iflow", ".iflow/commands/researchspec-<id>.md", "cursor"),
  tool("junie", "Junie", ".junie", ".junie/commands/researchspec-<id>.md", "description"),
  tool("kilocode", "Kilo Code", ".kilocode", ".kilocode/workflows/researchspec-<id>.md", "plain", { detectionPaths: [".kilo", ".kilocode"] }),
  skillsOnly("kimi", "Kimi Code", ".kimi-code", { legacySkillsDirs: [".kimi"], detectionPaths: [".kimi-code", ".kimi"] }),
  tool("kiro", "Kiro", ".kiro", ".kiro/prompts/researchspec-<id>.prompt.md", "description"),
  tool("lingma", "Lingma", ".lingma", ".lingma/commands/researchspec/<id>.md", "named"),
  skillsOnly("vibe", "Mistral Vibe", ".vibe"),
  tool("oh-my-pi", "Oh My Pi", ".omp", ".omp/commands/researchspec-<id>.md", "description", { replaceColon: true, injectArguments: true }),
  tool("opencode", "OpenCode", ".opencode", ".opencode/commands/researchspec-<id>.md", "description", { replaceColon: true }),
  tool("pi", "Pi", ".agents", ".pi/prompts/researchspec-<id>.md", "description", {
    detectionPaths: [".pi"], retiredSkillRoot: ".pi/skills", replaceColon: true, injectArguments: true,
  }),
  tool("qoder", "Qoder", ".qoder", ".qoder/commands/researchspec/<id>.md", "named"),
  tool("qwen", "Qwen Code", ".qwen", ".qwen/commands/researchspec-<id>.md", "description-arguments"),
  skillsOnly("rovodev", "Rovo Dev CLI", ".rovodev", { detectionPaths: [".rovodev/skills", ".rovodev"] }),
  tool("roocode", "Zoo Code", ".roo", ".roo/commands/researchspec-<id>.md", "plain-heading"),
  tool("trae", "Trae", ".trae", ".trae/commands/researchspec-<id>.md", "trae"),
  tool("zcode", "ZCode", ".zcode", ".zcode/commands/researchspec/<id>.md", "named"),
  skillsOnly("minimax-code", "MiniMax Code", ".agents", { detectionPaths: [".minimax"] }),
  tool("command-code", "Command Code", ".agents", ".commandcode/commands/researchspec-<id>.md", "plain", { detectionPaths: [".commandcode"] }),
  skillsOnly("amp", "Amp", ".agents", { detectionPaths: [".amp"] }),
  skillsOnly("agents", "Shared .agents skills", ".agents", { detectionPaths: [".agents/skills"] }),
].map((definition) => {
  const profiles: Partial<Record<ToolId, AgentProfileToolDefinition>> = AGENT_PROFILES;
  const retiredAgentProfile = RETIRED_PROFILES[definition.id];
  return {
    ...definition,
    entry: DOCUMENTED_ENTRIES[definition.id] ?? DISCOVERY_ENTRY,
    agentProfile: profiles[definition.id],
    ...(retiredAgentProfile && { retiredAgentProfile }),
    promptGuard: GUARD_DEFINITIONS[definition.id],
  };
});

export function resolveToolIdAlias(toolId: string): string {
  return TOOL_ID_ALIASES[toolId] ?? toolId;
}

export function getTool(id: string): ToolDefinition | undefined {
  return TOOLS.find((toolDefinition) => toolDefinition.id === resolveToolIdAlias(id));
}

export function parseToolExpression(expression: string): string[] {
  const ids = [...new Set(expression.toLowerCase().split(",").map((value) => resolveToolIdAlias(value.trim())).filter(Boolean))];
  if (ids.includes("all") || ids.includes("none")) {
    if (ids.length !== 1) throw new Error("'all' and 'none' cannot be combined with tool IDs.");
    return ids[0] === "all" ? [...TOOL_IDS] : [];
  }
  const unknown = ids.filter((id) => !getTool(id));
  if (unknown.length) throw new Error(`Unknown tool ID: ${unknown.join(", ")}. Valid IDs: ${[...TOOL_IDS, "windsurf"].join(", ")}`);
  return ids;
}

export function toolSupportsCommands(tool: ToolDefinition): boolean {
  return Boolean(tool.command);
}

export function toolSkillsRoot(tool: ToolDefinition, projectRoot: string): { scope: "project"; root: string; manifestRoot: string } {
  const manifestRoot = skillDirectory(tool);
  return { scope: "project", root: path.join(projectRoot, manifestRoot), manifestRoot };
}

function skillDirectory(tool: ToolDefinition): string {
  return path.posix.join(tool.skillsDir, "skills");
}

export function isNativeHost(id: string): boolean {
  return id !== "agents";
}

export function resolveTools(ids: readonly string[]): ToolDefinition[] {
  return [...new Set(ids.map(resolveToolIdAlias))].flatMap((id) => getTool(id) ?? []);
}

export interface DeliveryTargets {
  selected: readonly ToolDefinition[];
  hosts: readonly ToolDefinition[];
  skills: SkillDestinations;
  delivery: DeliveryMode;
}

export function resolveDeliveryTargets(ids: readonly string[], delivery: DeliveryMode): DeliveryTargets {
  const selected = resolveTools(ids);
  const hosts = selected.filter((tool) => isNativeHost(tool.id));
  const byConsumer = new Map<string, string>();
  for (const tool of selected) {
    if (delivery !== "commands" || !tool.command) byConsumer.set(tool.id, skillDirectory(tool));
  }
  const roots = new Map<string, SkillDestination>();
  if (byConsumer.size) {
    roots.set(SHARED_SKILL_ROOT, { kind: "shared", directory: SHARED_SKILL_ROOT });
    for (const tool of TOOLS) {
      const directory = byConsumer.get(tool.id);
      if (directory && !roots.has(directory)) {
        roots.set(directory, { kind: "compatibility", directory, hostId: tool.id });
      }
    }
  }
  return { selected, hosts, skills: { roots: [...roots.values()], byConsumer }, delivery };
}

export async function detectTools(projectRoot: string): Promise<string[]> {
  const detected: string[] = [];
  for (const definition of TOOLS) {
    const candidates = definition.detectionPaths ?? (definition.skillsDir === ".agents" ? [] : [definition.skillsDir]);
    if ((await Promise.all(candidates.map((candidate) => fileExists(path.join(projectRoot, candidate))))).some(Boolean)) detected.push(definition.id);
  }
  return detected;
}

export function orderTools(configured: readonly string[], detected: readonly string[]): ToolDefinition[] {
  const configuredSet = new Set(configured.map(resolveToolIdAlias));
  const detectedSet = new Set(detected.map(resolveToolIdAlias));
  return [...TOOLS].sort((left, right) => rank(left.id) - rank(right.id) || left.name.localeCompare(right.name));
  function rank(id: string): number { return configuredSet.has(id) ? 0 : detectedSet.has(id) ? 1 : 2; }
}

function tool(id: ToolId, name: string, skillsDir: string, commandPath: string, format: CommandFormat, options: Omit<ToolExtras, "detectionPaths"> & { detectionPaths?: readonly string[] } = {}): Omit<ToolDefinition, "entry"> {
  return { id, name, skillsDir, ...options, command: { scope: "project", format, path: projectCommand(commandPath), ...optionsForCommand(options) } };
}

function skillsOnly(id: ToolId, name: string, skillsDir: string, extras: ToolExtras = {}): Omit<ToolDefinition, "entry"> {
  return { id, name, skillsDir, ...extras };
}

interface ToolExtras {
  retiredSkillRoot?: string;
  legacyCommand?: string;
  legacySkillsDirs?: readonly string[];
  detectionPaths?: readonly string[];
  setupNote?: string;
  replaceColon?: boolean;
  injectArguments?: boolean;
}

function optionsForCommand(options: ToolExtras) {
  return {
    ...(options.legacyCommand ? { legacyPath: projectCommand(options.legacyCommand) } : {}),
    ...(options.replaceColon === undefined ? {} : { replaceColon: options.replaceColon }),
    ...(options.injectArguments === undefined ? {} : { injectArguments: options.injectArguments }),
  };
}
