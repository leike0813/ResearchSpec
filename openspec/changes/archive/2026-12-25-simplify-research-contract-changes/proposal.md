# Proposal

## Why

首次记录明确要求也要提案会造成重复确认。现有已接受变更的指令可能指向尚不合法的归档操作，难以证明哪些承诺已真正落实。

## What Changes

- **BREAKING** 区分首次记录、保持含义的维护和实质改变。明确的人类决定可原范围复用，探索性意向不构成批准。
- 统一项目变更文档与影响分析，保留接受、实际编辑、验证和应用的区别。修正旧规格与 schema `"2"` 包结构的冲突。
- **BREAKING** 协调者自动归档已应用且验证通过、已拒绝或已取代的变更。暂缓事项保持可发现，历史引用跨归档稳定。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `research-task-usage` — 何时直接维护、何时提出项目变更。
- `contract-change-proposal` — 项目变更文档、决策、应用、验证和归档。
- `companion-skills` — 治理职责与人类决定的范围。
- `cli-interface` — 按状态返回合法操作并完成验证与归档。

## Impact

系列 04，依赖 01 的事件历史和 03 的规格身份。影响 project change 合同、CLI graph/context、Companion 指令、文档和事务测试。自动归档仅指研究项目中的 Change，仓库的 OpenSpec 归档流程不变。
