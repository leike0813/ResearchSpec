# Proposal

## Why

混合检索在上一轮开发集的首屏比离线少命中一条，首位少命中 21 条。Codex 的只读沙箱中，推理子进程还会在读写标准流时失败，让启用语义检索的项目实际回退到离线。

## What Changes

- 让本地推理通过已有管道在受限环境中收发请求和结果。保留现有超时、终止和回退。
- 对含汉字的请求加强词法证据。对各语言中词法前两名均明显领先的情况，避免较弱交集占据首位，保留语义独有候选。
- 在相同目录和缓存上复验开发集、实际宿主和故障回退。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `local-semantic-search` 增加本地进程通信和中文检索的可观察行为。

## Impact

涉及检索排序与本地推理工作进程。沿用 `improve-hybrid-procedure-ranking` 的首屏规则和默认页大小。无需重新生成向量或授予额外权限。
