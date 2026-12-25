# Proposal

## Why

新会话能看到流程状态，却要从散落的文件和旧聊天中猜测研究目标、当前有效稿件和曾被否定的路线。项目需要可独立阅读、维护成本低的交接材料。

## What Changes

- 在研究项目根部按需维护 `RESEARCH.md` 与 `RESEARCH-HISTORY.md`。前者压缩当前全貌，后者保留对研究有长期价值的事件，支持人类直接编辑。
- **BREAKING** 持续工作改由相关目录的 README 或等效材料承接，取消固定任务笔记位置的强制要求。保留用户原件，不批量搬迁。
- 主 Agent 先取得概览与正式状态，再按请求核对局部记录、材料和规格。按实质变化维护上下文，无需每轮写日志。
- CLI 暴露有界的发现信息，正文保持普通 Markdown，不进入流程权威。

## Capabilities

### New Capabilities

- `research-context` — 项目概览、研究历史、按需读取与维护。

### Modified Capabilities

- `research-task-usage` — 普通研究连续性与委派时的上下文责任。
- `research-task-continuity` — 就地记录、材料差异和恢复行为。
- `arsu-run-usage` — 研究记录与运行协议分离。
- `companion-skills` — 协调者读取现状与验证交接。
- `procedure-routing` — 普通执行权限与记录归属。
- `cli-interface` — 上下文发现的静态边界。

## Impact

系列 01，其他四项以此处的信息归属为基础。涉及 Navigate、共享指引、项目入口、工作区发现、CLI 状态、文档及恢复验收。保留 schema `"2"`，不注册 Task，不调用模型。
