---
sidebar_position: 1
title: 项目介绍
description: 面向任意 AI Agent 的学术研究、论文写作、同行评议与专利/软著工作流框架
---

# ResearchSpec

**ResearchSpec 让任意 AI Coding / Research Agent 通过跨平台能力包与普通项目文件，系统化地完成学术研究、论文写作、同行评议、专利与软著工作。**

它不会把能力锁死在某一个 Agent 平台里，也不会把几十上百个 Skill 一次性塞进上下文。ResearchSpec 只向宿主安装 **1 个固定入口（`researchspec-navigate`）**，根据你的自然语言需求从 **436 个按需 Procedure** 与 **63 个学科/工具领域包** 中检索并加载当前所需步骤，把论文、报告、交底书与笔记保留在你自己的普通项目目录里。

> **当前版本（v0.1.4）**：已正式发布至 npm（[`researchspec`](https://www.npmjs.com/package/researchspec)）。直接运行 `npm install --global researchspec` 即可安装，也可按 [安装指南](/installation) 让 AI Agent 自动完成安装与初始化。

## 它能帮你做什么？

| 领域 | 常见任务 | 内置 / 可选能力 |
| --- | --- | --- |
| **深度文献调研** | 文献检索、筛选、证据分级、系统综述筛选与 PRISMA 报告 | `deep-research`、`sr-screener` |
| **论文撰写与润色** | 研究问题确立、提纲、分章起草、引用/主张核查、默认写作 Guard | `academic-paper`、`paper-humanizer` |
| **同行评议与审稿回复** | 多视角结构化同行评议、审稿意见原子化拆解、逐轮回复 | `academic-paper-reviewer`、`review-response` |
| **跨阶段科研全流程** | 调研 -> 写作 -> 审阅 -> 修订的跨阶段协同 | `academic-pipeline` |
| **浏览器交互审阅台** | 在本地或可信局域网浏览器界面中批注冻结的 Markdown、QMD、LaTeX、DOCX 或 PDF 初稿 | [审阅工作台](/guides/review-workspace) |
| **专利与软著材料** | 专利检索/情报、交底书与 CNIPA XML 申报、OA 答复、中国软著 R11 材料 | [专利与软著](/guides/patents-and-ip) |
| **63 个领域技能插件** | 生物信息、药学、化学、材料科学、金融、历史、教育等（ANZSRC 2020） | [领域插件](/guides/plugins) |
| **Zotero 文献库（可选）** | 通过 Zotero-Agents 进行有来源依据的查询、获取、分析、综合与整理 | [文献适配器](/guides/literature) |

## 核心工作方式

1. **单一固定入口、436 个按需 Procedure**：`researchspec init` 只向你的 Agent 宿主投影 `researchspec-navigate`（支持 **36 个 AI 工具**，包括 Codex、Claude Code、Cursor、Antigravity、Gemini CLI 与 OpenCode）。匹配能力在运行时通过 `list procedures --query` 发现，仅在选中后按需加载。
2. **普通工作保持轻量**：简单的文献综合、起草或审阅任务以 **Standalone 模式**运行——Agent 把普通文件写在 `researchspec/` 之外，并通过普通 Markdown 任务笔记（`work/researchspec-notes/<task-id>.md`）跨会话延续。
3. **需要时提供正式把关**：当任务需要**人工确认 Gate**、**分支 Decision**、**并行/汇合步骤**或**多轮修订**时，ResearchSpec 使用**冻结的 Graph run**，由 CLI 作为工作流状态推进的唯一权威。
4. **文件即接口**：ResearchSpec 从不调用 LLM API、不发送遥测，也不接管你的稿件。已确认的承诺保存在 `researchspec/specs/`，草稿与交付物保存在你的普通项目目录中。

## 两种运行方式

| 模式 | 适用场景 | 记录内容 |
| --- | --- | --- |
| **Standalone（普通模式）** | 日常文献综述、起草、润色、单次专利或软著材料准备 | `researchspec/` 外的普通文件，以及可选的任务笔记 |
| **Graph Run（受控流程）** | 正式 Gate 或 Decision、并行/汇合阶段、修订轮次或可审计的工作流状态 | 冻结的 `graph.yaml`、`run.yaml`、各节点记录、Gate 结论、Decision 与 `handoff.md` |

## 核心概念

| 概念 | 含义 |
| --- | --- |
| **Navigate（`researchspec-navigate`）** | 安装到你的 AI Agent 宿主中的唯一用户可见 Skill/命令 |
| **Procedure** | 声明了输入/输出角色的按需能力（`procedure:<id>`） |
| **Stable Specs（稳定规约）** | `researchspec/specs/` 下的四份已确认契约（`project.md`、`sources.yaml`、`claims.yaml`、`manuscript.yaml`） |
| **Boundary Deliverable（边界交付物）** | `researchspec/` 之外的普通项目文件，按角色与安全相对路径映射 |
| **Gate / Decision** | 由人明确确认的检查点，记录在所属节点实例中 |
| **Selector** | `status --json` 返回的精确标识符（例如 `procedure:...`、`profile:...`、`node:...`、`gate:...`） |

## 从这里开始

- **[安装指南](/installation)** — 从源码安装、让 AI Agent 自动安装，并初始化工作区
- **[快速入门](/quick-start)** — 完成第一次 Standalone 普通任务与受控 Graph 工作流
- **[工作流模型](/guides/workflow)** — 理解 Standalone 模式、Graph run、Gate、Decision 与 Handoff
- **[CLI 命令参考](/cli)** — 全部 16 个命令的完整语法、选项与示例
