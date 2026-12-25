---
sidebar_position: 1
title: 工作流模型
description: 理解 Standalone 普通模式、受控 Graph 模式、Handoff、Gate 与 Decision
---

# 工作流模型

按这次要交付的成果选择模式。改一段文字或准备回复清单可以跨会话保持普通模式。整篇论文、系统纳排或完整返修和回复优先推荐适用的 Graph。正式把关、分支、并行汇合与修订轮次需要 Graph。

## 两种模式如何选择？

| 对比项 | Standalone（普通模式） | Graph（受控流程模式） |
| --- | --- | --- |
| **适用场景** | 文献综合、起草、润色、单次专利/软著材料制作 | 完整同行评议、多轮审稿回复、系统综述筛选、跨阶段流水线 |
| **状态文件** | 无（仅写入 `researchspec/` 之外） | 冻结的 `graph.yaml`、`run.yaml`、`nodes/*.yaml`、`handoff.md` |
| **跨会话延续** | 根 `RESEARCH.md` 项目概览、按需记录的根 `RESEARCH-HISTORY.md` 历史，以及材料旁的 `README.md` 或等效记录 | `researchspec status --json` -> `instructions <selector>` |
| **人工 Gate / Decision** | 不需要 | 通过 `decide` 单独人工确认 |

按 `status --json` 和精确指令优先恢复同题未完成的 Run。已完成的历史运行不抢占。要求停止时保留待决控制。

---

## Standalone 模式

1. 在 Agent 对话中描述研究目标。
2. `researchspec-navigate` 核对 `status --json`、项目概览和相关材料，再通过 `list procedures --query` 找到候选能力，用 `show` 确认后用 `instructions procedure:<id>` 加载执行契约。
3. 实质性撰写稿件正文前，Agent 会审查现有文件，与你对齐研究范围/目标期刊/格式/引用要求，并核查证据限制。
4. 成果保存至 `researchspec/` 外的普通路径（如 `work/`、`manuscript/`）。
5. 若工作还会继续，在材料旁的 README 或报告中记下已核实的输入、输出、证据限制、未决问题与下一步。项目现状变化时更新概览，有长期影响的决定写入历史。

在材料不明或交接时，也可用 `instructions procedure:<id> --input materials.yaml` 与 `check procedure:<id> --input delivered.yaml` 做只读核对。

---

## 受控 Graph 模式

需要正式流程控制时，CLI 按确定性文件协议运转：

```text
status --json -> instructions <selector> --json -> start / decide / advance -> status --json
```

### 1. 根入口确认与冻结图

Agent 会核实能复用已有材料的入口，说明收益、起点、所需输入、交付、人工决定、来源政策、工具、风险和成本。你可以拒绝，只做独立部分，保留正式保证的缺口。只有明确确认后才会启动新的根 Run。

```text
researchspec/runs/<run-id>/
  run.yaml
  graph.yaml      # 该次 run 的权威冻结图定义
  handoff.md      # 可直接编辑的边界输入输出映射
  nodes/
    <node>.yaml   # 各节点执行记录与 Gate/Decision 记录
```

子 profile 节点会创建唯一绑定的 child run 并继承根图授权，无需二次 run 级启动确认，但其中的每个 Gate 和 Decision 仍需逐一人工确认。

### 2. 边界交付物与 Handoff

稿件、报告、审稿意见与数据文件都保存在 `researchspec/` 之外，ResearchSpec 不复制或哈希绑定这些文件。`handoff.md` 记录它们的 `role`、`type`、安全相对 `path`、`purpose` 与已知限制。

### 3. Gate、Decision 与 `advance`

- **Formal Gate**：Agent 或检查器负责收集证据，但结论（`pass` / `pass_with_conditions` / `fail`）必须由人通过 `decide gate:<run>/<gate> --verdict ... --actor-name "..."` 写入。
- **失败 Gate 覆盖**：必须单独使用 `--override`、`--actor-name` 与 `--reason` 确认。
- **Graph Decision**：分支选择通过 `decide decision:<run>/<decision> --choice ... --actor-name "..."` 逐个确认。
- **完成节点**：Gate 或 Decision 确认本身不会完成节点，还需提交产出并运行 `advance node:<run>/<node> --input advance.yaml`。

### 4. 稳定规约与 Project Change

首次确认和不改变原意的修正直接写入 `researchspec/specs/` 下的相关文件（`project.md`、`sources.yaml`、`claims.yaml` 或 `manuscript.yaml`）。探索中的想法保留在工作材料旁。

实质改变已有承诺时，用 `propose <id>` 和 `decide change:<id>` 记录变更和决定。同一范围已有明确决定时无需重复确认。接受后修改目标，运行 `check specs` 和 `check changes`，逐项核实实际结果符合批准范围，再用 `decide change:<id> --mark-applied` 标记落实并主动执行 `archive <id>`。暂缓事项保留在活动目录。
