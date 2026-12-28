# Proposal

## Why

每个 CLI 进程都要重新加载本地语义模型。上轮匿名管道实验显示，复用模型和分词器能显著缩短连续查询，但没有覆盖独立命令。

## What Changes

- 允许已启用 hybrid 的用户在受保护的本机 Unix socket 上复用短时推理进程，空闲 60 秒后退出。
- 保留原单次进程路径、缓存检查和故障回退。用独立 CLI 和开发集验证。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `local-semantic-search` 明确允许私有本地进程通信，限定生命周期、查询隔离、版本和回退。

## Impact

涉及本地推理进程、开发及用户文档、运行时测试和评测证据。无依赖、网络监听、工作区配置或缓存格式变化。
