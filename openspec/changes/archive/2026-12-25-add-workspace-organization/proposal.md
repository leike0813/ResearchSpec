## Why

0.2.0 改变了研究记录的存放方式。已有项目需要从分散的笔记、材料和历史流程中恢复可靠的工作起点，旧格式项目还可能在加载 Navigate 前就被拒绝。

## What Changes

- 由 Navigate 按需调用内置独立 Procedure `workspace-organization`，支持普通项目接入、同格式整理、跨格式升级和日常治理。
- 按研究用途分批盘点，先展示依据、风险与操作范围，再按批准方案整理信息、移动和归档材料、修复引用。删除、覆盖另行授权。
- 为已识别的历史工作区提供显式迁移预览和执行入口，先完整备份，再转换可验证的规格，保留历史控制记录。普通更新和未知格式维持原有保护。
- 支持暂停、核验与续做。当前有效 Run 原样保留，历史流程仅提供重新进入当前 Graph 的证据。

## Capabilities

### New Capabilities

- `workspace-organization` — 盘点、计划、分批执行、治理、验证与恢复。
- `workspace-migration` — 历史格式识别、备份、受管转换、故障恢复与交接。

### Modified Capabilities

- `framework-core` — 为一次性转换限定旧格式读取边界。
- `cli-interface` — 为 update 增加显式转换模式并保留普通命令零写入约束。
- `procedure-routing` — 通过 Navigate 发现并独立激活整理流程。
- `research-task-usage` — 约定首次接入、升级与正式流程续接的交互。
- `research-context` — 根据旧记录恢复研究上下文。
- `research-task-continuity` — 恢复中断的整理和持续研究任务。
- `semantic-workspace-layout` — 明确授权重组时的路径与引用保护。

## Impact

涉及 CLI 启动和写入计划、Procedure 目录与指令、Navigate 两种入口、用户使用模型、维护规则、发布验证与历史样例。维持十六个顶层命令和单一基础 Skill。普通研究文件由主 Agent 按授权处理。CLI 仅转换受管工作区，不执行旧项目脚本或安装依赖。
