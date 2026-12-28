# Proposal

## Why

混合检索每次查询都要启动独立进程。即使与模型并行加载，为 25 万个词条重建完整前缀树仍拖慢短查询。

## What Changes

- 在锁定的本地分词器中跳过单条请求不可能匹配的前缀树路径。
- 对比独立进程耗时、资源用量、分词与向量、开发集检索和离线回退。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

无。保留 local-semantic-search 的只读、隔离与超时约束。

## Impact

仅涉及推理子进程、开发文档和验收记录。不改目录、模型、缓存格式和 CLI。
