# Proposal

## Why

Agent 只知道产物应在 `researchspec/` 之外，容易在项目根部散落临时文件，或为已有数据和论文再造平行目录。后续会话需要从材料用途稳定地找到工作位置。

## What Changes

- 尊重用户显式位置与已有语义目录，空项目按需建立数据、文献、代码、实验、稿件、工作和交付区域。
- 连续工作按研究目的聚合，目录内部自由组织。保留原始材料、专用包的约束及现有工程引用，避免交付时强制复制。
- 共用路径提示、委派范围与有界检查，分别说明哪些是 Agent 责任、哪些是 CLI 能核验的事实。

## Capabilities

### New Capabilities

- `semantic-workspace-layout` — 目录判断、材料保护、交付与写入例外。

### Modified Capabilities

- `procedure-routing` — 向主 Agent 和 worker 传递同一写入范围。
- `procedure-material-inspection` — 明确计划与实交检查的作用范围。

## Impact

系列 02，依赖 01 的概览与就地记录。涉及 Procedure packet、material inspection、图节点输出路径、Navigate 和专用包的生成源。保持可选的普通材料检查，不安装宿主拦截器，不整理历史文件。
