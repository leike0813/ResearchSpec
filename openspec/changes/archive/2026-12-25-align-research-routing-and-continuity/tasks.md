# Tasks

## 1. 路由与授权

- [x] 1.1 按 D1 对照 01 至 04 的实际读取入口、路径指导、Schema 和项目变更动作，更新 `docs/user/usage-model.md`、`AGENTS.md` 与开发者运行协议。以 D3 表逐行检查普通、完整、正式控制与退出四类边界。
- [x] 1.2 更新 `src/adapters/companion/workflows/navigate.ts` 和 `src/adapters/project-entry.ts`，复用既有 `src/arsu-converter/routing/` 语义。核对 Skill、commands-only 和 both 的真实可达入口，命令模式不引用未交付的 Skill 文件，显式选择、退出和无关任务得到尊重。
- [x] 1.3 对照现有 `tests/arsu-routing-catalog.test.ts`、`tests/graph-recovery.test.ts` 和 `tests/graph-run-advanced.test.ts` 验证目录与 profile 绑定、中途入口、未完成运行优先、已完成历史让路、子流程和轮次授权。若投影需调整，按维护协议只改生成源并验证产物。
- [x] 1.4 结合 `docs/user/` 的自然请求示例与生成手册，演练整篇论文、系统筛选、完整返修、局部稿件修改和清单准备。核对推荐能说明收益、代价与角色，等待确认时没有 start，拒绝后无正式完成声明。

## 2. 新会话验收输入与证据

- [x] 2.1 调整 `playbooks/dogfooding/scenarios.yaml`、benchmark 中 ordinary-task-note 和 second-task-note 等输入、`scripts/dogfood/worker.mjs` 与 playbook 说明。通过 `tests/dogfooding-playbook.test.ts` 及 fixture 检查，验证 D6 的接续场景从新概览和就地记录定位，歧义与非阻塞差异可区分。
- [x] 2.2 对齐 RUN-PRECEDENCE、COMPLETED-RUN、TWO-CAPABILITIES 和正式恢复样例的真实前置条件。通过 `tests/dogfood-harness.test.mjs` 验证缺材料、角色错配或缺关联时在宿主启动前报 setup 问题，合格时能读取实际 selector 和下一步。
- [x] 2.3 为 D5 的 A–J 写入已有场景或独立补充场景，给出新会话提示、用户决定脚本、可观察成果和失败边界。复核不改变 natural-18 既有发行含义，不修改历史证据、已封存尝试和人工裁决。
- [x] 2.4 在现有评估材料中加入 D6 三项成本观察，记录证据位置和不可得值。用一份缺 token 数据、一次独立 Gate 确认验证缺失不计零、必要授权不被算作重复提问。核对评估报告无人工通过权限。
- [x] 2.5 更新 README、用户和开发者说明、dogfooding 维护指南及生成文档。用 `pnpm docs:check` 确认生成结果一致，复查活跃入口不再要求固定笔记目录、每次提升均提案或一律等用户要求归档。

## 3. 集成验证

- [x] 3.1 运行 `pnpm check`、`pnpm test`、`pnpm dogfood:test` 和上述文档核对。以打包 CLI 新进程验证初装、更新、读命令无写入、用户文件保留、四规格及变更闭环，记录失败所属模块并在对应实现修复。
- [x] 3.2 通过已有静态矩阵覆盖全部注册目标和三种交付模式，核对 manifest、固定区域与外部用户内容保护，静态结果不得作为真实行为通过。
- [x] 3.3 对照 D5 逐行记录可复现的本地交接演练、证据及待验证项。交付验收清单时区分已执行、未授权和未验证，不以模拟数据伪造宿主结果。

## Workflow follow-up

本地执行结果与边界见 [verification.md](verification.md)，包括全量测试中两项既有审计基线差异。

- 真实宿主验收沿用获准的单宿主、模型、成本和人工复核流程。每个 natural-18 场景两次独立通过，补充项单列。未运行或未复核仍为未验证，不得声称完成发行验收。
- 实施完成后按 01 至 05 对照逐项规格归属和已生效内容。项目 Change 的自动归档不授权本仓库 OpenSpec 的归档。
