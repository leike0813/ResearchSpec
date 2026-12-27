# 在可信局域网向主机 Agent 提问

## Why

作者在电脑 A 运行 Agent，在同一可信网络的电脑 B 审阅。目前 LAN 会话没有讨论，简单放开原服务会把协调端带到网络上。

## What Changes

- 首次授权可选仅审阅或同时讨论。旧 LAN 授权继续仅审阅。
- 浏览器在同一任务中引用一处或多处文字提问，主机本地的当前 Agent 回答。保留单问题等待、回执和恢复。
- 明确传输、费用、持链风险和撤销方式，禁止浏览器持有 Agent 凭据。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `review-result-file-handoff` 界定 LAN 讨论通道及协调端隔离。
- `review-workspace-discussion` 扩大已授权范围，规范上下文、恢复和咨询边界。

## Impact

通用 v2、session 服务和内部命令、Navigate 与打包指引。无需账户、多用户协作或额外模型服务。可与选区修复并行设计。
