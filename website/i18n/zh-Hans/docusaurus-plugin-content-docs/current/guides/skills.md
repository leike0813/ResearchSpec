---
sidebar_position: 2
title: 技能、Procedure 与宿主
description: 单一 Navigate 入口、隐藏的 436 个 Procedure 目录、39 个交付目标与托管子代理配置
---

# 技能、Procedure 与宿主

ResearchSpec 只安装 **1 个固定入口（`researchspec-navigate`）**，其余能力全部按需发现，从而保持你的 AI 宿主目录整洁。

## 唯一固定入口：`researchspec-navigate`

`researchspec-navigate` 是宿主目录中唯一的基础 Skill 或命令入口。它核对上下文和当前状态，就地维护记录，为完整流程推荐匹配的 Graph。遇到宽泛请求，Skill 查路由参考，纯命令入口可直接检索 Procedure 和 `list profiles`，两者都先核实实际的 profile 指令。

对于经过审查的宿主，`researchspec init` 还会安装：
- **项目入口规则**（例如 Codex/OpenCode 的 `AGENTS.md` 托管区域、Claude Code 的 `.claude/rules/researchspec.md`、Cursor 的 `.cursor/rules/researchspec.mdc`），让宿主在新会话中注意到 ResearchSpec。
- **默认写作 Guard**（`researchspec/hooks/paper-humanizer/`），可通过 `--paper-humanizer-guard on|off` 开关。

## 按需 Procedure 目录（共 436 个）

ResearchSpec 不向 Agent 上下文塞入几百个 Skill，而是从内置与插件注册表派生一个运行时 **Procedure 目录**：

```bash
researchspec list procedures --query "systematic review screening" --json
researchspec show procedure:sr-screener --json
researchspec instructions procedure:sr-screener --json
```

该目录包含：
- **5 个 ARSU 工作流**：
  - `deep-research` — 系统性文献检索、获取与证据综合
  - `academic-paper` — 从研究问题到章节的分步论文撰写
  - `academic-paper-reviewer` — 结构化、可追溯的稿件同行评议
  - `academic-pipeline` — 调研、写作、审阅与修订的跨阶段编排
  - `sr-screener` — 系统综述筛选、排除审计与 PRISMA 报告（*需要 POSIX 文件锁；Windows 请使用 WSL*）
- **Companion 工作流**（`propose`、`decide`、`verify`）与 **77 个核心能力**（文献分级、主张审计、引用核查、`paper-humanizer`、`review-response`、专利流程等）
- **领域插件 Procedure**（仅在显式安装对应插件域并校验 manifest hash 后激活）

## 支持的 AI 宿主（39 个目标）

运行 `researchspec list tools` 可查看全部 **39 个注册目标**，包括 `codex`、`claude`、`cursor`、`antigravity`、`gemini`、`github-copilot`、`opencode`、`cline`、`kilocode`、`kimi`、`trae`、`qoder`、`qwen`、`devin`（`windsurf` 别名）、`continue`、`factory`、`hermes`、`junie`、`kiro`、`lingma`、`vibe`、`oh-my-pi`、`pi`、`rovodev`、`roocode`、`zcode`、`agents` 等。

## 托管子代理配置

用 `researchspec list tools --limit 50 --json` 查看 `native_roles`。Codex、Cursor、CodeArts、iFlow、ForgeCode、Rovo Dev 和 Kiro 的角色权限尚未核实，由主 Agent 直接执行。更新会移除未修改的旧角色，保留本地修改。

已核实项目角色权限的宿主还会收到两个非入口配置。
- `researchspec-executor` — 执行符合条件的纯 LLM 产出节点
- `researchspec-reviewer` — 执行符合条件的纯 LLM 检查/观察节点

子代理从不与用户对话，也不直接修改 ResearchSpec CLI 状态；它们将结构化简报返回给 Navigate，由 Navigate 在执行任何 CLI 修改前校验产出。

## 可选 Zotero 文献适配器

选择 `--literature-adapters zotero-library` 会增加七个专用 Skill（`zotero-library-agent`、`zotero-library-query`、`zotero-literature-acquisition`、`zotero-literature-analysis`、`zotero-research-synthesis`、`zotero-library-curation`、`zotero-bridge-cli`）。详见 [文献适配器](/guides/literature)。
