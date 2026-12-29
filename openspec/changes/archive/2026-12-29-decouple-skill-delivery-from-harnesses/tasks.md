# Tasks

## 1. 明确输入与结果

- [x] 1.1 复用 adapters、graph-cli-main、literature-adapters 和 managed-installation-paths 测试，记录设计表中各组合的现有可观察行为。只补缺失的混合交付与选择变更用例。
- [x] 1.2 在 tools.ts 和 workspace-delivery.ts 区分公开选项、真实宿主与物理目录，统一解析默认选择、别名、模式回退和清理范围，保留 TUI 和 CLI 契约。

## 2. 拆分交付职责

- [x] 2.1 从 delivery.ts 提取按目录规划的 Skill 交付逻辑，复用于 Navigate 和 literature-adapters/delivery.ts。消除按工具 ID 查询写入目录及从文件所有者反推宿主的逻辑。
- [x] 2.2 让命令、自定义 Agent、project-entry.ts 和 prompt-guard.ts 只接收适用的原生宿主及入口。核对通用目标、真实宿主和混合选择的 status、check、doctor、Zotero 报告与告警。
- [x] 2.3 在 managed-target.ts、installations.ts 和 legacy-reconciliation.ts 收拢 v1 兼容与清理，验证旧 Codex 记录、切换宿主、最后一个消费者退出、重复刷新、漂移、路径越界、符号链接、预览及失败回滚。

## 3. 独立验收

- [x] 3.1 更新 scripts/verify-package.mjs 和受影响的投影检查，按独立预期验证成品。删除无调用方的旧接口，复核通用交付不再依赖宿主注册表，原生逻辑无需针对通用选项分支。
- [x] 3.2 运行类型检查、相关测试、打包校验、36 × 3 投影矩阵和 OpenSpec 严格校验。比对配置、清单、入口引用、权限及诊断，分别报告文件验证与真实宿主验证范围。
