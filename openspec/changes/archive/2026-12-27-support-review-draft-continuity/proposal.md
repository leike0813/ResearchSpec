# 在个人设备间接续未提交审阅

## Why

电脑 B 上的未提交意见保存在当前浏览器，回到主机 A 可能找不到草稿。作者需要可选择地接续工作，同时防止旧标签覆盖新内容。

## What Changes

- 默认保留浏览器本地草稿，显式启用同一任务的跨设备接续。
- 同步当前快照的可恢复编辑和阅读位置，展示保存、离线、冲突及恢复状态。
- 保存草稿与提交反馈使用分离的写入路径，提供安全的换稿、撤销和失败处理。

## Capabilities

### New Capabilities

- `review-draft-continuity` 单人跨端恢复与冲突处理。

### Modified Capabilities

- `interactive-manuscript-review-workspace` 界定本地草稿和经同意的主机暂存。

## Impact

依赖阅读位置与会话权限边界。只在已授权的在线通用工作台增加受限草稿资源。无需实时协同、账户或云端存储。
