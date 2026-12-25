# Proposal

## Why

只按技术控制特征选择模式会让完整研究请求退化成零散工作。需要用真实研究结果和无聊天恢复验证整套设计，避免为局部请求增加流程成本。

## What Changes

- **BREAKING** 先识别研究上下文和相关未完成 Run。明确请求完整流程且有适用 Graph 时优先推荐，确认后启动，保留退出权。局部任务与普通接续保持轻量。
- 支持利用既有成果中途进入，正式工作与普通工作使用同一套目录和项目记忆，保留正式控制独立确认。
- 统一 Skill、命令、宿主入口及验收场景，区分真实宿主行为、静态投影与 CLI 测试。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `arsu-user-routing` — 完整流程优先、局部执行和中途进入。
- `procedure-routing` — Graph 的独占权限与退出边界。
- `agent-tool-delivery` — 多种交付模式的统一入口。
- `arsu-user-model-acceptance` — 跨会话、变更和工作区结果验收。
- `dogfooding-harness` — 可复现前置条件与成本观察。

## Impact

系列 05，集成 01 至 04。涉及路由投影、Navigate、宿主入口、打包验证、dogfood 工作样例与评估规则、用户和开发文档。保留单入口、现有图引擎及十六个顶层命令，不增加轻量 Run。
