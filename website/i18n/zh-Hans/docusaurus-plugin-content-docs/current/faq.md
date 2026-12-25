---
sidebar_position: 99
title: 常见问题
description: 关于安装、AI Agent 支持、工作流模式、插件与许可证的高频问题
---

# 常见问题

### ResearchSpec 到底是做什么用的？

它为 AI Agent 提供一套跨平台、基于文件的科研、论文写作、同行评议、专利与软著工作流框架。它不在不同宿主间重复维护提示词，也不一次性塞入几百个 Skill，而是只安装一个入口 `researchspec-navigate`，按需从 436 个 Procedure 中匹配当前任务并交付普通项目文件。

### 支持哪些 AI Agent 工具？

目前共支持 **36 个宿主目标**（包括 `codex`、`claude`、`cursor`、`antigravity`、`gemini`、`github-copilot`、`opencode`、`cline`、`kilocode`、`kimi`、`trae`、`qoder`、`qwen`、`devin`/`windsurf` 等）。运行 `researchspec list tools` 可查看完整清单及各宿主的入口发现机制。

### ResearchSpec 会自己调用大模型 API 或额外扣费吗？

不会。ResearchSpec CLI **不集成任何 LLM API，也不发送任何遥测**。所有推理与写作由你自己的 AI Agent 宿主完成。

### 我必须先学会 CLI 才能使用吗？

不需要。运行一次 `researchspec init` 后，在你的 AI Agent 里直接用自然语言提需求即可。CLI 命令主要用于初始化、查看状态（`status`）、校验健康度（`check`/`doctor`）、管理插件（`plugin`）以及确认正式 Gate/Decision。

### 如何安装 ResearchSpec？

直接运行 `npm install --global researchspec` 即可全局安装（需要 Node.js 22 或 24）；仅开发或试用未发布分支时才需要从源码构建（`pnpm install:stable`）。详见[安装指南](/installation)。

### `researchspec init` 会直接开始写论文吗？

不会。`init` 会创建 `researchspec/`（规约、profiles、配置、写作 Guard），并把 `researchspec-navigate` 投影到你选择的 Agent 宿主。只有你让 Agent 处理任务时研究才开始；Graph 流程也只有在确认 profile entry 摘要后才会启动。

### 普通任务必须走 Graph 流程吗？

不需要。文献综述、起草、润色和单次专利或软著材料准备都可以在 **Standalone 模式**下跨会话继续，工作记录放在材料旁的 README 或报告中。需要正式 Gate、分支 Decision、并行汇合、多轮修订或可审计状态时才使用 Graph。

### 稿件、报告和专利文件保存在哪里？

保存在 `researchspec/` 之外的普通项目目录（如 `work/`、`manuscript/`、`work/patents/`）。ResearchSpec 不会复制、哈希绑定或接管这些文件，`handoff.md` 只记录安全相对路径与角色。

### 确认 Gate 后会自动进入下一步吗？

不会。`decide gate:<run>/<gate>` 只记录本次 Gate 结论（`pass` / `pass_with_conditions` / `fail`）。要完成执行节点并推进流程，必须在产出就绪后单独运行 `advance node:<run>/<node> --input ...`。

### 如何启用领域插件、混合语义检索或 Zotero？

- **63 个领域插件**：`researchspec plugin list --summary` 浏览，`plugin show <id>` 查看详情，`plugin install <id> --yes` 安装。
- **混合语义检索**：`researchspec update --procedure-search hybrid`（向用户共享缓存下载约 140 MB 模型与独立 CPU runtime）。
- **Zotero 集成**：安装 Zotero 与 [Zotero-Agents](https://github.com/leike0813/zotero-agents) 后，运行 `researchspec init . --tools <id> --literature-adapters zotero-library`（或 `update`）。

### 可以直接手改 ResearchSpec 目录里的文件吗？

你可以编辑规格内容、变更正文、run 的 `handoff.md` 和外部交付物。首次确认的事实可直接记录并检查。实质改变已有承诺时，要先接受对应的项目变更。变更状态、决定以及 `run.yaml`、`graph.yaml`、`nodes/*.yaml` 中的流程状态均由 CLI 维护。

### `doctor` 会自动修复问题吗？旧版工作区怎么办？

`researchspec doctor` 只读诊断。用 `researchspec update --migrate-workspace --dry-run` 预览[旧格式迁移](./cli/update)，确认范围后把 `--dry-run` 换成 `--yes` 执行。原件保存在 `.researchspec-backup/legacy/`。未知格式保持原样。schema "2" 项目可以直接请 Navigate 整理材料、恢复研究记录。
