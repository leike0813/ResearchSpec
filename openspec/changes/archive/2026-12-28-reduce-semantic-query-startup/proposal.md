# Proposal

## Why

上一轮混合检索的中位数约 2.35 秒，推理本身通常只占几十毫秒。每次调用都会加载分词器和模型，启动时间占了大头。

## What Changes

在同一个短时推理进程里并行初始化分词器与 CPU 模型。以完全相同的候选排名和证据为前提，比较实际查询时延、子进程耗时与内存。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

无。只优化实现，保留本地只读查询、有效期限、失败回退及现有索引格式。

## Impact

限于推理工作进程、测试、开发说明和性能验收记录。沿用已锁定的 Transformers.js 与本地资源，无需安装依赖或变更配置。
