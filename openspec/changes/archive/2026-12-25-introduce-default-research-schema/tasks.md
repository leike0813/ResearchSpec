# Tasks

## 1. 收敛四份规格的定义

- [x] 1.1 按 D1、D2 在 `src/core/contracts/` 建立单一内置集合，更新 `docs/user/usage-model.md`、`AGENTS.md` 和架构说明。核对四项身份、用途、模板与现有 `specs.*` 对照表，区分三种版本和权限。
- [x] 1.2 合并 `src/core/workspace/layout.ts` 与 `src/cli/handlers/graph-bootstrap.ts` 的重复初值，沿用 `stable-specs.ts`、`graph-workspace.ts` 校验。扩展 `tests/graph-workspace.test.ts`，验证新工作区可解析且首次空值、旧内容保护、dry-run 和再次初始化行为不变。
- [x] 1.3 用同一组目标驱动工作区索引、`project-change.ts`、`graph-workspace.ts` 及 `graph-context.ts` 的目标判断。运行现有 graph context 测试，验证允许四项、拒绝非法目标，不弱化跨文件引用校验。

## 2. 稳定输入与读取面

- [x] 2.1 从同一声明提供 `STABLE_SPEC_PATHS`，核对 `src/capabilities/registry.ts` 与 `src/core/runtime/graph-run.ts`。通过 `tests/capability-registry.test.ts`、`tests/graph-run.test.ts` 及关联用例验证图准入、消费及缺失映射的错误边界。
- [x] 2.2 更新 CLI catalog、分派、graph / graph-context 处理及帮助目录，接入 D3 两个只读选择器。扩展 `tests/graph-context-cli.test.ts` 与 `tests/graph-cli-static.test.ts`，验证四项简卡、单份指导、未知 ID 与路径输入拒绝、文件不变及命令数量不变。
- [x] 2.3 更新 Navigate、用户示例和生成手册。用“先定期刊”“摘要突出贡献”“筛选几百篇候选”验证相关指令、证据引用和允许未确定状态，确认没有把所有模板注入每次请求。
- [x] 2.4 执行 `pnpm check`、`pnpm docs:check`。从打包 CLI 贯通 init、show、instructions、check 及真实 profile 的稳定输入解析，确认包外没有隐式模板或工作区自定义加载依赖。

## 本地验收

- `pnpm check`、`pnpm docs:check`、改动文件 ESLint 和 12 个相关测试文件的 96 项测试通过。
- 将 `npm pack --ignore-scripts` 生成的包解压到临时目录，复用本地依赖。项目内放置同名自定义定义后，离线初始化的四份规格仍与改动前逐字节一致。简卡和单份指导均可查询。
- 在临时项目先填期刊，另存 300 条候选书目，来源和主张留空仍通过严格检查。随后用一条已采纳来源和一条 `tentative` 主张核对摘要章节引用。空模板未带出项目值。
- 用内置 `minimal` profile 和模拟输入启动，`rq` 的 `project_intent` 解析到 `researchspec/specs/project.md`。推进到 `methodology` 后 `check all --strict` 通过。此演练验证 CLI 和安装内容，未调用宿主模型。
