---
sidebar_position: 2
title: 术语表
description: ResearchSpec 核心概念与术语简明解释
---

# 术语表

**Boundary deliverable（边界交付物）** — 保存在 `researchspec/` 之外的普通项目文件（稿件、报告、审稿意见、专利材料、数据集等），由 handoff 按角色和安全路径引用。

**Companion workflow** — 框架级内置 Procedure（`navigate`、`propose`、`decide`、`verify`）；其中只有 `researchspec-navigate` 会投影到宿主 Skill 列表，其余位于按需 Procedure 清单中。

**Decision** — 由人确认的范围、主张、结构、分支或失败 Gate 覆盖选择，记录在所属 node 实例或 project change 中。

**Domain plugin（领域插件）** — 按 ANZSRC 2020 学科组或工具域组织的静态经审查 Skill 包，可选安装到工作区。

**Formal Gate** — profile 中声明的学术质量检查点，其结论（`pass` / `pass_with_conditions` / `fail`）必须由人确认。

**Frozen graph（冻结图）** — 启动 run 时复制到运行目录的 `graph.yaml` 快照，作为该次 run 的唯一调度权威。

**Graph profile** — 位于 `researchspec/profiles/` 下的可复用工作流模板。

**Handoff** — 运行目录中可直接编辑的 `handoff.md`，记录边界输入输出的角色、路径、用途、来源、使用方和限制。

**Navigate（`researchspec-navigate`）** — 唯一默认投影给 AI 宿主的固定入口，负责自然语言路由、按需检索与确认把关。

**Procedure** — 声明了输入输出角色的可按需加载能力，通过 `researchspec instructions procedure:<id>` 激活。

**Project change** — 位于 `researchspec/changes/` 下、实质改变已有承诺的提案。接受后修改并核实相关规格，再执行 `decide change:<id> --mark-applied` 和 `archive <id>`。已拒绝或被取代的提案可直接归档，暂缓事项保留在活动目录。

**Run** — 位于 `researchspec/runs/<run-id>/` 的一次冻结图执行。

**Stable specs（稳定规约）** — 位于 `researchspec/specs/` 下的四份权威文件（`project.md`、`sources.yaml`、`claims.yaml`、`manuscript.yaml`），保存已确认的研究承诺。

**Standalone mode（普通模式）** — 不创建 run、node、handoff、Gate 或 Decision，直接将成果写入 `researchspec/` 之外的工作方式。

**Task note（任务笔记）** — 材料旁的工作记录，可以直接复用 README 或报告。它说明做过哪些尝试、证据能支持什么以及下一步做什么。
