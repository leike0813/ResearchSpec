---
sidebar_position: 1
title: 用户使用模型
description: ResearchSpec 的进入、确认、执行、恢复与结束权威规则摘要
---

# 用户使用模型

本页概述 [`docs/user/usage-model.md`](https://github.com/leike0813/ResearchSpec/blob/main/docs/user/usage-model.md) 中的产品级规范。

## 核心心智模型

```text
研究目标
  -> researchspec-navigate 核对项目概览、正式状态和材料，再选择 Procedure
  -> 普通工作（Standalone）：交付 researchspec/ 外的项目文件，通过任务笔记延续
  -> 受控工作（Graph）：确认入口并冻结图 -> CLI 记录 run、node、Gate 与 Decision
```

## 入口与能力发现

- `researchspec init` 只准备 schema `"2"` 工作区、四份空白稳定规约、预设 profiles 与 `researchspec-navigate` 宿主投影，从不自动启动学术工作。
- 默认只向宿主投影 `researchspec-navigate`（及支持的宿主非入口子代理配置）；5 个 ARSU 工作流、3 个 Companion 工作流、77 个核心能力和 63 个领域插件全部保留在运行时派生的隐藏 Procedure 目录中。
- 显式启用 `--literature-adapters zotero-library` 后，会额外投影 7 个 Zotero 文献 Skill。

## 人工确认边界

- 确认根 profile entry 只授权该根 run 的冻结图（及其内部声明的绑定子 run）。
- 每一个 **formal Gate**、**graph Decision**、**失败 Gate 覆盖**、**领域插件安装**、**异模型子代理评审** 以及 **Quarto 可执行脚本渲染**，都必须单独取得明确的人工确认。

## 文件、状态与跨会话恢复

- 成果文件保存在 `researchspec/` 之外；`handoff.md` 只记录语义角色与安全相对路径，不复制或哈希绑定这些文件。
- 只有 CLI 可以修改 `run.yaml`、`graph.yaml` 和 `nodes/*.yaml`。
- 主 Agent 在根目录的 `RESEARCH.md` 维护当前目标和材料入口，在 `RESEARCH-HISTORY.md` 记录重要事件，具体进展留在材料旁。这些文档归用户所有。`status --json` 仅报告两个根文件的可用性。恢复时优先处理相关的未完成 Run。
