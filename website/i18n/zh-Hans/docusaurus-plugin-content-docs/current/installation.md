---
sidebar_position: 2
title: 安装指南
description: 通过 npm 或让 AI Agent 自动安装 ResearchSpec，并初始化研究工作区
---

# 安装指南

ResearchSpec（**`0.2.2`**）已正式发布至 npm，直接通过 `npm` 即可全局安装（或让你的 AI Agent 自动安装并配置）；仅在参与开发或试用未发布分支时才需要从源码构建。

## 环境要求

| 要求 | 版本 | 说明 |
| --- | --- | --- |
| **Node.js** | **22 或 24**（`>=22`） | Node 20 已终止生命周期，不在支持范围内 |
| **npm** | 随 Node.js 自带 | 用于常规全局安装 |
| **AI Agent 宿主** | 支持的任意宿主 | 如 Codex、Claude Code、Cursor、Antigravity、Gemini CLI、OpenCode 等 |

---

## 方式一：通过 npm 全局安装（推荐）

```bash
npm install --global researchspec
researchspec --version
```

如使用 `pnpm` 也可运行 `pnpm add --global researchspec`，或用 `npx researchspec --version` 临时调用。

---

## 方式二：让 AI Agent 自动安装与配置

如果你使用的是具备终端与文件操作能力的 AI Agent，只需把下面这段提示词连同你的工具名和目标目录发给它：

> 请帮我安装并配置 ResearchSpec：
> - 仓库地址：`https://github.com/leike0813/ResearchSpec.git`
> - 我要使用的 AI 工具：`<例如 codex / claude / cursor / antigravity>`
> - 我要初始化的研究项目目录：`<例如 /path/to/my-research>`
>
> 请先检查 `node -v`（>=22），运行 `npm install --global researchspec` 安装 CLI；初始化前向我确认可选功能（`--procedure-search hybrid`、`--literature-adapters zotero-library`、`--delivery`），最后运行 `researchspec init`、`researchspec check all --strict` 与 `researchspec doctor` 并汇报结果。

**给 Agent 的安全约束**：未经用户明确确认，不要自动开启 `--procedure-search hybrid`（会向用户缓存下载约 140 MB 模型与 CPU runtime）或 `--literature-adapters zotero-library`（需要本机已安装 Zotero 与 Zotero-Agents）。

---

## 方式三：从源码安装（仅用于开发或未发布分支）

仅当你需要参与开发或测试 `dev` / `main` 上尚未发布的变更时使用（需要 `pnpm 10.13.1` 与 `git`）：

```bash
git clone https://github.com/leike0813/ResearchSpec.git
cd ResearchSpec
corepack enable
pnpm install --frozen-lockfile
pnpm build
pnpm install:stable
researchspec --version
```

`pnpm install:stable` 会先打包为独立 npm tarball 再全局安装，后续在源码目录继续运行 `pnpm build` 不会影响全局 `researchspec` 命令；如需改动即时生效，可用 `npm link` 替代。

---

## 初始化研究工作区

在你的研究项目目录运行 `init`（**`init` 只准备环境，不会启动任何学术工作**）：

```bash
mkdir my-research && cd my-research
researchspec init . --tools codex
researchspec check all --strict
```

### `init` 会生成什么？

- `researchspec/config.yaml` 与 `researchspec/tool-installation-manifest.json`
- `researchspec/specs/`：四份初始稳定规约（`project.md`、`sources.yaml`、`claims.yaml`、`manuscript.yaml`）
- `researchspec/profiles/`：预设 Graph 工作流模板
- `researchspec/hooks/paper-humanizer/`：经审查宿主的默认项目级写作 Guard
- 宿主入口文件：唯一的 `researchspec-navigate`（支持子代理的宿主还会投影非入口的 `researchspec-executor` 与 `researchspec-reviewer`）

### 常用初始化参数

| 参数 | 可选值 | 说明 |
| --- | --- | --- |
| `--tools <ids>` | `all` \| `none` \| 逗号分隔的工具 ID | 替换完整的宿主工具选择（共 39 个目标） |
| `--delivery <mode>` | `skills` \| `commands` \| `both` | 投影形式（新建默认 `skills`；省略保留现有配置） |
| `--literature-adapters <ids>` | `all` \| `none` \| `zotero-library` | 启用或移除可选 7 Skill Zotero 文献适配器 |
| `--procedure-search <mode>` | `offline` \| `hybrid` | `offline` 零下载；`hybrid` 准备约 140 MB 本地模型与 CPU runtime |
| `--paper-humanizer-guard <mode>` | `on` \| `off` | 开关默认项目级写作 Guard（默认 `on`） |
| `--yes` | 布尔标志 | 跳过低风险交互确认（仅 `--yes` 不会授权下载 `hybrid` 模型） |

常见 `--tools` ID 包括：`codex`、`claude`、`cursor`、`antigravity`、`gemini`、`github-copilot`、`opencode`、`cline`、`kilocode`、`kimi`、`trae`、`qoder`、`qwen`、`devin`（兼容别名 `windsurf`）、`minimax-code`、`command-code`、`amp` 以及 `agents`。运行 `researchspec list tools` 可查看全部 39 个选项。

启用 `zotero-library` 需要提前安装 Zotero 与 [Zotero-Agents 插件](https://github.com/leike0813/zotero-agents)。ResearchSpec 不会探测或安装它们。

---

## 更新与卸载

CLI 升级后，在研究项目目录下运行 `update` 刷新托管文件（不会覆盖你的研究内容）：

```bash
researchspec update
```

需要更换整套工具或 Adapter 选择时，在原项目目录再次运行 `researchspec init` 即可。旧版或未知格式工作区会被报告为 unsupported 并保持原样。

卸载全局 CLI：

```bash
# 可选：先从工作区移除干净的 Zotero Adapter 投影
researchspec update --literature-adapters none

npm uninstall --global researchspec
```

## 故障排查

- `researchspec doctor`：只读诊断工作区完整性、规则遮蔽、Hook 漂移与插件状态。
- `researchspec check all --strict`：严格校验 schema `"2"` 工作区契约。
