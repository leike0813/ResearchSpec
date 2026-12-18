---
sidebar_position: 3
title: 快速入门
description: 从初始化工作区到完成第一个普通交付物和受控 Graph run
---

# 快速入门

完成[安装](/installation)后，初始化一个项目目录并验证：

```bash
mkdir my-research && cd my-research
researchspec init . --tools codex
researchspec check all --strict
```

如需对接本机 Zotero 文献库（需预先安装 Zotero 与 [Zotero-Agents](https://github.com/leike0813/zotero-agents)）：

```bash
researchspec init . --tools codex --literature-adapters zotero-library
```

## 1. 用自然语言直接开始（Standalone 普通模式）

在 `my-research` 目录打开已配置的 AI Agent（如 Codex、Claude Code、Cursor 等），直接说出你的研究目标——无需记住内部 Procedure ID 或 CLI 参数。

示例请求：

> “请帮我梳理生成式 AI 对高校写作教学的影响，先找近年的研究，说明主要发现、证据限制和争议点，再给我一份可继续修改的综述提纲。”

> “请帮我按目标期刊规范审视 `draft/manuscript.md` 的论证结构与引用完整性，改稿前先给出修改方案。”

> “请帮我为当前仓库的代码准备中国软件著作权登记 R11 一般交存材料。”

背后发生了什么：
1. 你的 Agent 触发 `researchspec-navigate`。
2. Navigate 运行 `researchspec list procedures --query "<你的原始需求>" --json` 检索候选能力，用 `show` 检查候选，再用 `instructions procedure:<id> --json` 加载匹配的执行契约。
3. 对于不需要正式 Gate 或多阶段编排的普通任务，Agent 停留在 **Standalone 模式**，把产出写到 `researchspec/` 之外（如 `work/`、`manuscript/`）。
4. 对于跨会话的普通任务，Agent 会在 `work/researchspec-notes/<task-id>.md` 保存普通 Markdown 笔记，方便你在新会话中直接衔接。

## 2. 启动受控流程（Graph 模式）

当任务需要**人工确认 Gate**、**分支选择 Decision**、**并行/汇合执行**、**多轮同行评议修订**或**可审计状态**时，Navigate 会推荐一个 Graph profile，并先展示 **profile entry 摘要**：

- 路由、入口 ID 与首个节点；
- 前置条件与已确认的 handoff 输入；
- 预期边界输出；
- 图中的正式 Gate 与 Decision；
- 预期工作量与交互负载。

只有在你确认后，Agent 才会启动根 run：

```bash
researchspec start profile:academic-paper --input start.yaml --confirmed-by "Your Name"
```

执行过程中：
1. 交付物仍写在 `researchspec/` 外，由该次 run 的 `handoff.md` 按角色映射。
2. 每个正式 Gate 或 Decision 都需要你通过 `researchspec decide ...` 明确确认。
3. 确认 Gate 只记录结论——要完成节点，仍需单独提交产出并运行 `researchspec advance node:<run>/<node> --input advance.yaml`。

## 3. 恢复进度或导出上下文

新开会话先查看当前工作区状态：

```bash
researchspec status --json
```

按照返回的精确 selector 运行 `researchspec instructions <selector> --json`，再用 `start`、`decide` 或 `advance` 继续。

需要共享或归档有界工作流上下文（不包含 run 私有临时工作和外部交付物字节）时：

```bash
researchspec pack --output context.zip
```
