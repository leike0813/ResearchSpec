# Proposal

## Why

四份稳定规格已有数据校验，但路径、初始化内容与角色映射分散。Agent 缺乏低成本判断何时应读、应写哪一份规格的入口。

## What Changes

- 以 `academic-research` 为唯一内置 Research Schema，统一标识、用途、模板、读取时机和维护指导。
- 支持先看四份摘要，再按需获取一份规格的详细指令，避免在所有 Procedure 中复制领域规则。
- 从同一声明派生初始化、发现和绑定信息，保留原有数据格式、校验器、引用完整性及正式图授权。

## Capabilities

### New Capabilities

- `research-schema` — 默认研究规格与渐进式 Agent 指导。

### Modified Capabilities

- `framework-core` — 当前工作区的稳定规格来源与初始化。
- `cli-interface` — 在现有读取命令下查看 Schema 及单份指导。

## Impact

系列 03，沿用 01 的上下文分层，供 04 和 05 消费。涉及 core contracts、layout、bootstrap、workspace index、capability registry、CLI 目录、手册与测试。无自定义加载、配置选择或新的流程引擎。
