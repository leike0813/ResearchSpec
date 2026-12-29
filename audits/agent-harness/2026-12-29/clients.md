# 共享 Skill 核实：18 个宿主

核实时间：2026-12-29。依据为 `audits/agent-harness/2026-12-29/README.md`、本地 `../agent-harness-wiki/registry/chapter-current.yaml` 固定的 Wiki 章节、`src/adapters/tools.ts`、`src/adapters/agent-profiles.ts` 与现有测试。版本盘点基于安装元数据。另在隔离临时目录调用 Pi 的资源加载器，没有发起模型请求。

本文对应任务 4.1、4.2 的证据，以及任务 3.4 的路径核对。机器可读的版本来自已安装包的 `package.json` 或 Python 元数据。二进制无法可靠读取版本时记为未知，不按文件时间推断版本。

## 结论摘要

- 10 个客户端在 Wiki 与 OpenSpec 的免链接交付策略上一致，可作为共享根候选：Antigravity、Cline、Cursor、Factory、Gemini、Copilot、Kilo、Kimi、OpenCode、Pi。这里的“一致”指文档和安装策略依据，仍不是客户端运行验收。
- 8 个客户端在 Wiki 有共享根依据，OpenSpec 仍采用专用链接目录：Auggie、Crush、Devin、Junie、Vibe、Rovo Dev、Zoo Code、Trae。当前保留专属副本，先用客户端验收消除同名和信任差异。
- 本机没有发现 7 个客户端的可执行入口：Cursor、Auggie、Devin、Junie、Rovo Dev、Zoo Code、Trae。Devin 只有 `~/.config/devin` 配置痕迹，不能据此认定 CLI 已安装。未发现的客户端保留现有副本，并标记为未验证。
- 3.4 已确认四处需要分开处理的边界：Antigravity 的旧 `.agent/skills` 与新 `.agents/workflows`，CoStrict 的 `.cospec` 与 CSC `.costrict`，Kilo 的 CLI `.kilo` 与旧 `.kilocode`，以及 Cline 的项目根、全局优先和 VS Code 与 CLI 的 Hook 差异。

## 任务 4.1：10 个宿主

### 原文核实结果

| 客户端 | 本机版本或可用性 | 信任与生效条件 | 发现根、优先级与同名规则 | 共享根结论 |
| --- | --- | --- | --- | --- |
| Antigravity | `agy` 可执行文件存在，版本未知 | 项目 hooks 与自定义 Agent 需工作区信任；Wiki 未把 Skill 扫描列为独立信任门 | CLI 读取 `.agents/skills`，保留 `.agent/skills` 兼容；同层 `.agents/skills` 覆盖 `.agent/skills`；显式配置优先；Skill 优先于同名旧 workflow；全局与项目同名顺序未明确 | 文档与上游均为共享候选；先验证旧根兼容与同名结果 |
| Cline | CLI 3.0.77；未发现 VS Code Cline 扩展 | CLI 无工作区信任门，实际由工具批准策略控制；VS Code 另有扩展配置 | 项目根依次 `.clinerules/skills`、`.cline/skills`、`.claude/skills`、`.agents/skills`，后写覆盖先写；全局 `~/.cline/skills` 覆盖项目同名；CLI 另有用户级 `~/.agents/skills` 兼容位 | 文档与上游均为共享候选；必须验证全局同名覆盖和 CLI 与 VS Code 差异 |
| Cursor | 本机未发现 | 项目权限和 hooks 受工作区信任约束；Wiki 未明确信任是否阻断 Skill 加载 | 项目 `.cursor/skills`、`.agents/skills` 等四类根；根之间同名优先级未给出；只确认已安装市场插件优先于本地同名插件 | 文档与上游均为共享候选；同名顺序仍是缺口，先跑 `/skills` 观察 |
| Factory Droid | `droid` 可执行文件存在，版本未知 | 项目与文件夹权限规则、样式需要工作区信任；项目 Skill 是否受信任约束未明确 | Folder/Project 高于 Project 插件、Personal、User 插件、Built-in；组织插件最高；mission/automation 有各自优先；同桶重名会报告 overridden 或忽略 | 文档与上游均为共享候选；先验证工作区信任和同桶重名 |
| Gemini CLI | CLI 0.36.0；VS Code companion 0.20.0 | 未受信任工作区的项目设置整体置空；项目 `.gemini/skills` 与 `.agents/skills` 仅在工作区受信时加载 | 内置 < 扩展 < 用户 < 工作区；同一层 `.agents/skills` 别名覆盖 `.gemini/skills`；工作区同名覆盖低层 | 文档与上游均为共享候选；项目信任是硬前提 |
| GitHub Copilot | CLI 1.0.95；VS Code Copilot Chat globalStorage 存在，版本未提取 | 项目设置、插件、Skill、MCP、Hook 需工作目录信任；仓库设置受托管策略约束 | `.github/skills` > `.agents/skills` > `.claude/skills` > 父目录 `.github/skills` > 个人目录；first found wins；去重按 `SKILL.md` 的 `name` 而非目录名 | 文档与上游均为共享候选；验证 `name` 冲突、仓库设置和信任 |
| Kilo Code | CLI 7.11.3；VS Code 扩展 7.8.8 | CLI 项目内容按不可信处理，但 Skill 仍被发现，信任影响 shell 占位符和外部路径；环境变量开关默认关闭 | 扫描顺序：内建 → 兼容目录 → `.kilo`/`.kilocode` 等配置目录 → `skills.paths` → `skills.urls`；后扫描覆盖先扫描；项目 `.kilo/skills` 文档上优先于全局；项目内 `.kilo` 与 `.kilocode` 均读取 | 文档与上游均为共享候选；CLI 与 VS Code 扩展必须分开核验 |
| Kimi Code | CLI 2.2.0；VS Code 扩展 0.9.0 | 项目 MCP/Agent 覆盖文件要求信任审查；项目 Agent 文件可覆盖系统提示；Wiki 未说明 Skill 本身另有信任门 | 项目 `.kimi-code/skills` 与 `.agents/skills`；用户 `~/.kimi-code/skills` 与 `~/.agents/skills`；作用域优先级 Project > User > Extra > Built-in；同名按扫描顺序 | 文档与上游均为共享候选；先验证项目同名和多根去重 |
| OpenCode | CLI 2.6.7 | 受管配置来源独立；Skill 可由 deny/ask 权限隐藏或拦截；Wiki 未说明工作区信任门 | 内建 < `.claude/skills` < `.agents/skills` < 全局配置目录 < 项目 `.opencode/skills` < 显式 `skills`；后写覆盖先写；`.agents` 兼容根始终参与 | 文档与上游均为共享候选；验证配置禁用外部根时的回退 |
| Pi | CLI 1.12.0 | 项目 `.pi/skills`、`.agents/skills` 等是受保护资源，必须先授予项目信任；默认询问；拒绝信任会跳过这些资源 | 默认用户 `~/.pi/agent/skills` 与项目 `.pi/skills`，另支持 `.agents/skills` 并向上搜索至仓库根；同名保留先发现项并告警 | 文档与上游均为共享候选；信任拒绝和向上搜索必须纳入验收 |

## 任务 4.2：8 个宿主

### 原文核实结果

| 客户端 | 本机版本或可用性 | 信任与生效条件 | 发现根、优先级与同名规则 | 共享根结论 |
| --- | --- | --- | --- | --- |
| Auggie | 本机未发现 | Wiki 未记录项目信任门、沙箱或单 Skill 禁用；只有全局限定 `--no-skills` 等开关 | 1.x 优先级：用户 `~/.augment/skills` > 工作区 `.augment/skills` > `~/.agents/skills` > 当前目录及父目录中的 `.augment`、`.claude`、`.agents`；同名取高优先级 | Wiki 有共享依据，OpenSpec 仍建链接；本机未安装，保留副本 |
| Crush | 二进制存在，内嵌模块版本 v0.98.1 | 没有项目信任提示；配置按可信代码执行，写入权限就是安全边界 | 内置先入列，随后磁盘按工作目录、git 根和用户目录；去重保留最后一次，用户覆盖内置；`disabled_skills` 过滤；子目录优先于 monorepo 根 | Wiki 有共享依据，OpenSpec 仍建链接；保留副本，先验证同名覆盖和配置安全 |
| Devin | 本机未发现 CLI；仅 `~/.config/devin` 存在 | 工作区信任默认开启，可用 `--respect-workspace-trust` 覆盖；项目/组织拒绝优先；Skill 权限不能越过组织 deny | 项目 `.agents/skills`、`.devin/skills`、`.windsurf/skills`、`.kiro/skills`，全局对应位置；普通 Skill 同名优先级未记载；插件 Skill 带命名空间 | Wiki 有共享依据，OpenSpec 仍建链接；本机未安装，保留副本 |
| Junie | 本机未发现 | 项目配置和项目 Skill 在未受信任项目不加载；显式 `--config-location` 在未信任项目也生效 | 默认项目与用户位置含 `.agents/skills`；同名时项目优先，用户同名被跳过；关闭默认位置会连 `.agents/skills` 一起关闭 | Wiki 有共享依据，OpenSpec 仍建链接；本机未安装，保留副本 |
| Mistral Vibe | 2.26.1 | 项目层仅在当前工作目录受信时参与，信任记录在 `$VIBE_HOME/trusted_folders.toml`；`--add-dir` 隐式受信 | 顺序：显式 `skill_paths` → 项目 `.vibe/skills` → 项目 `.agents/skills` → 用户 `$VIBE_HOME/skills` → 用户 `~/.agents/skills`；内置先占名，同名先到先得 | Wiki 有共享依据，OpenSpec 仍建链接；先验证受信目录与内置占名 |
| Rovo Dev CLI | 本机未发现 | 由组织级和站点级 Rovo Dev 开关控制；没有单独的 Skill 级信任开关；工具权限在用户配置 | 项目 `.rovodev/skills` 或 `.agents/skills`，用户 `~/.rovodev/skills` 或 `~/.agents/skills`；内置 > 用户 > 项目；同作用域 `.rovodev` 与 `.agents` 同名未决 | Wiki 有共享依据，OpenSpec 仍建链接；本机未安装，保留副本 |
| Zoo Code | 本机未发现 Zoo Code 或 Roo 扩展 | Wiki 未记录 Skill 扫描的工作区信任门；自定义工具自动批准，需单独信任代码 | 项目 `.roo` mode 专属 > 项目 `.roo` 通用 > 项目 `.agents` mode 专属 > 项目 `.agents` 通用 > 全局同级；同 source 先 `.agents` 后 `.roo`，`.roo` 胜出 | Wiki 有共享依据，OpenSpec 仍建链接；本机未安装，保留副本 |
| Trae | 本机未发现 | 权限规则主要在用户 `~/.trae/permission/global.json`；Wiki 未记录 Skill 发现的工作区信任门 | 项目 `.trae/skills` 与 `.agents/skills`；同名时 `.trae/skills` 优先；全局与项目同名未明确；禁用项目 Skill 写入 `.trae/skill-config.json` | Wiki 有共享依据，OpenSpec 仍建链接；本机未安装，保留副本 |

### 与上游安装器行为的差异

Wiki 对 Crush、Devin、Rovo Dev、Zoo Code、Trae 明确记录项目根直接扫描，对 Auggie、Junie、Vibe 也有共享目录或兼容目录依据。OpenSpec 2.4.2 的安装器仍把这 8 项放在 `SKILL_LINKED_TOOL_IDS`，通过符号链接把共享 Skill 挂到专用目录。ResearchSpec 采用受管副本、冲突检测和保留用户修改的交付方式，不能直接复制上游的链接策略，否则会改变清单所有权、退休路径和多宿主去重行为。

因此这 8 项先保留专用副本。要切换共享根，至少需要对应客户端确认：项目根被扫描、同名规则符合清单、相对资源可读、重载生效、项目信任不会静默跳过。

### 设计验收口径与未验证项

Pi 1.12.0 的 `DefaultResourceLoader` 在临时 HOME、独立仓库和内存设置下运行，关闭扩展、提示模板与用户上下文，使用 ResearchSpec 投影的 Navigate 和打包的七个 Zotero Skill。未信任时加载 0 项，模拟信任后连续调用两次 reload 均从项目 `.agents/skills` 加载 8 项，无诊断。通过 Navigate 的 baseDir 读取相对手册。另放同名 `.pi/skills` 副本后，加载器选用专属副本并报告冲突。未连接 Zotero，未写用户信任设置。其余 17 项未取得同等加载证据，保留副本。

## 任务 3.4：路径分歧与可实施建议

| 客户端 | 审计基线路径 | Wiki 当前证据 | 分歧与风险 | 建议 |
| --- | --- | --- | --- | --- |
| Antigravity | Skill `.agent/skills`；命令 `.agent/workflows/researchspec-<id>.md`；角色 `.agents/agents`；Hook `.agents/hooks.json` | CLI Skill 默认 `.agents/skills`，保留 `.agent/skills` 兼容；workflow 当前路径为 `.agents/workflows/{name}.md`；自定义 Agent 在 `.agents/agents`；Hook 在 `.agents/hooks.json` | Skill 目录是旧兼容位；命令目录与 Wiki 不一致；`.agents/agents` 会被 Kimi、Devin、Goose、OpenHands 等跨宿主读取 | 保留 `.agent` 作为探测和旧安装身份，先增加 `.agents` 探测但不立即改交付根。命令先同时记录旧路径，确认 CLI、`--agent`、headless 与 IDE 都支持 `.agents/workflows` 后再迁移，纯 commands 模式单独验收。不要把角色目录当成隔离目录 |
| CoStrict | Skill `.cospec/skills`；命令 `.cospec/researchspec/commands/researchspec-<id>.md` | CSC 文档路径为 `.costrict/skills`、`.costrict/commands/*.md`；相同名称时 Skill 优先于命令；`.cospec` 与 OpenSpec 命令适配器一致 | CoStrict CSC 与旧 `cs` 是不同命令，`.cospec` 与 `.costrict` 不是同一根；直接改名会让旧安装失去退休身份，IDE 与 CLI 也可能不一致 | 保留 `.cospec` 及旧安装清单用于退休，不静默替换为 `.costrict`。把 CSC 作为独立客户端核实后，再新增 `.costrict` 目标并保留 `.cospec` 兼容探测，命令格式按 CSC 的 command 约定单测 |
| Kilo Code | Skill `.kilocode/skills`；命令 `.kilocode/workflows/researchspec-<id>.md`；Hook `.kilo/plugin/researchspec-paper-humanizer.mjs` | CLI 扫描 `.kilo`、`.kilocode`、`.agents` 及兼容目录，项目 `.kilo/skills` 为当前推荐；CLI 原生插件在 `.kilo/plugin`；VS Code 扩展与 CLI 是不同客户端 | `.kilocode` 是旧配置兼容根，CLI 与 VS Code 扩展能力不同；CLI Hook 不能证明扩展会加载，扩展不能证明 CLI 插件生效 | 保留 `.kilocode` 探测和退役路径。拆分 CLI 与 VS Code 的诊断和验收，先用 `kilo` 7.11.3 验证 `.kilo` 共享根与插件加载，再决定是否把项目交付从 `.kilocode` 迁到 `.kilo` |
| Cline | Skill `.cline/skills`；命令 `.clinerules/workflows/researchspec-<id>.md`；Hook `.clinerules/hooks/UserPromptSubmit` | CLI 项目作用域是 `.cline/`，Skill 还扫描 `.clinerules/skills`、`.claude/skills`、`.agents/skills`；全局 `~/.cline/skills` 覆盖项目同名；CLI 使用 `.cline/hooks`，固定提交未消费 `CLINE_HOOKS_DIR`；无工作区信任门 | 项目 Skill 根相对可用，但全局同名会覆盖项目；命令与 Hook 仍绑定 `.clinerules`，当前 guard 文档限定 VS Code POSIX；CLI 与 VS Code 的扩展种类不同 | `.cline` 保留为 CLI 项目根，另验 `.clinerules` 旧兼容和全局覆盖测试。不要因为 CLI 文档提到 `.cline/hooks` 就替换现有 VS Code guard；为 VS Code 与 CLI 分开记录证据，纯 commands 模式确认 `.clinerules/workflows` 后再改 |

### 实施结果

Pi 改用共享根，仅按旧 manifest 退休未修改副本。其余客户端保留原 Skill 根。Antigravity 新命令采用文档指定的 `.agents/workflows`，旧 `.agent/workflows` 用作存量路径。早期 workflow 的长度限制可能影响完整命令，遇到限制请用 Skill。CoStrict 保留原交付目录并提示 CSC 差异。Kilo 识别两种项目目录，Cline 的 guard 仍限已审查的 VS Code POSIX 场景。

## 项目角色处置

各宿主的字段和作用域依据见[基线矩阵](README.md)的「角」列。以下是对 24 个旧映射和 4 个候选的处理。这里记录文件格式和声明的权限，实际工具列表仍须在委派前确认。缺少必要工具时由协调者处理。

| 宿主 | 结论 |
| --- | --- |
| Antigravity | 采用 read_file、edit_file、write_file，关闭作为主代理的入口。共享路径仍有跨客户端可见性。 |
| Auggie | 限定小写内置名，使用 find、web-fetch，排除 bash 和委派。 |
| Claude、CodeBuddy、Qwen | 保留允许列表和禁用列表，只在 Claude 使用 inherit。 |
| CoStrict | 仅声明文件工具，按 CSC 的子代理格式交付。团队模式的调度能力另算。 |
| Devin、Oh My Pi | 使用小写本地文件工具，省略委派工具。 |
| Factory | 写入动作显式采用 Create、Edit 和 ApplyPatch。 |
| Gemini | 采用 read_file、grep_search、write_file、replace 等原生名称。 |
| GitHub Copilot | 使用 read、search、edit、web 组，省略执行和代理组。 |
| Junie | 按已知内置组收窄到文件与搜索。 |
| Kilo CLI、OpenCode | permission 默认拒绝，再开放文件读写、检索与网页读取。 |
| Vibe | 保留独立 prompt，限制 enabled_tools 并禁用 bash、task。 |
| Qoder、Trae | 按逗号分隔的工具字段交付。 |
| Codex、Cursor | 暂停交付。现有 Codex TOML 只给出行为指令，Cursor 文件侧未确认 SDK 白名单可用。 |
| CodeArts、iFlow | 暂停交付。缺少当前 Wiki 证据证明旧工具集合受到约束。 |
| ForgeCode、Rovo Dev | 暂停交付。未核实旧映射中的工具标识及实际授权范围。 |
| Kiro | 暂停交付。旧 Bash 排除项不能代表 shell，write 组还包含删除。 |
| Kimi、Lingma、Command Code | 新增。分别使用大小写敏感的文件工具列表、逗号分隔工具名及 read_file、edit_file 等原生标识。 |
| Cline CLI | 暂不新增。项目 YAML 注册表与旧别名归一化已确认，部分别名会带入 run_commands，需核实完整写入权限。 |

暂停交付的宿主只保留原角色路径用于清单核验。更新会移除原样的受管角色，修改过的文件保留并报告。该变化不影响 Navigate、命令和已支持的 guard。

