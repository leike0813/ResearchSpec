# Proposal

## Why

共享 Skill 已能独立使用，但交付代码仍用宿主 ID 代表目录。Navigate 和 Zotero 先按 ID 找路径，项目入口与安装报告又从文件所有者反推使用者。结果是通用选项 `agents` 也进入原生宿主检查，写作钩子需要单独排除它。

## What Changes

- 在工作区规划时一次解析用户选择，分别得到 Skill 目标目录、各宿主可引用的入口和需要原生集成的宿主。
- 让 Navigate 和 Zotero 复用同一组目录。将命令、原生子代理、项目规则和钩子交给宿主适配逻辑。
- 将 `agents` 作为公开选项和历史清单值保留在边界处。共享目录的生命周期由实际交付需求决定。
- 保留初始化的第一步宿主选择、默认值、命令行参数、配置、诊断和现有安装结果。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

无。沿用 `agent-tool-delivery`、`cli-interface` 和 `dogfooding-harness` 的现行要求。

## Impact

涉及 `src/adapters/`、文献 Adapter 交付、CLI 选择与检查的衔接、安装包校验和投影测试。沿用工作区 schema 2 与安装清单 v1，无需数据迁移、新依赖或新增 Harness。
