# Tasks

## 1. 语义分类与包边界

- [x] 1.1 对照 01、03 与 D1，修订 `docs/user/usage-model.md`、`AGENTS.md`、共享指导和 Propose/Decide/Verify 的职责。用首次选刊、空字段已有承诺、假设式询问、明确指令和新增重大后果逐项复核，确认不重问、不扩大决定。
- [x] 1.2 收敛 `src/core/contracts/project-change.ts`、`graph-workspace.ts` 及工作区索引中的重复规则。复用 03 的目标集，验证现有 schema 2 包、重复目标、decision/outcome 不一致和未知文件的诊断。
- [x] 1.3 在 `src/cli/handlers/graph-context.ts` 保证安全唯一 ID、保留名、活动及归档冲突、链接和 create-only。扩展 `tests/graph-context-cli.test.ts`、`tests/graph-security.test.ts`，覆盖默认单文件、显式 design/tasks 三文件、可选 delta 与失败零覆盖。
- [x] 1.4 更新注释和变更指引，核对高影响批注能关联具体项目决定、仅措辞修订无需变更、审阅结果无正式授权，不恢复旧 Patch 运行时。

## 2. 接受、应用与归档

- [x] 2.1 让 `graph.ts` 的 instructions 与 `graph-context.ts` 的实际命令共用 D3 状态规则。通过参数化 CLI 用例验证 draft、proposed、deferred、accepted、applied、rejected、superseded 和 archived 的合法及拒绝动作一致。
- [x] 2.2 同步 command/payload catalog、CLI 分派、帮助及示例，加入互斥的 `decide change:<id> --mark-applied`，不新增顶层命令。验证错误 selector、混用参数及未接受状态拒绝，原有 Gate、Decision、override 不变。
- [x] 2.3 实现 D4 的目标与引用检查、可选 delta 校验及显式应用标记。验证 accept 不改 specs、仅 check 不推进、缺失目标或无效引用保持 accepted、成功保留原始决定。用新增和删除记录证明不会在应用后重放 delta。
- [x] 2.4 复用文件边界和当前字节前置条件保护写入与归档。用冲突、链接、dry-run、归档目标已存在和中断恢复用例证明不覆盖、不伪报成功、不重做已完成动作。
- [x] 2.5 更新 Navigate 和 `src/adapters/companion/shared-guidance.ts` 的收尾规则及用户示例。用改投期刊与因果改相关两个完整交互核对范围、应用说明、未完成影响、暂缓可见和拒绝/取代自动归档，无用户重复批准。

## 3. 跨文件闭环

- [x] 3.1 用实际打包 CLI 从 propose、show、instructions、decide、显式编辑、check、标记应用到 archive，核对 `list changes` 与 `show change:<id>` 均能从历史定位同一决定，归档后禁止再决策。
- [x] 3.2 执行 `pnpm check`、`pnpm docs:check` 及相关 graph context、安全和冲突测试。在 05 的会话中复核有效但语义未落实的情况不会被协调者当作完成。

## 本地验收

- `pnpm check`、`pnpm docs:check`、`pnpm lint` 及 10 个相关测试文件的 101 项测试通过。ARSU 转换输出检查和再生成一致性检查通过。未变更上游、研究能力或图定义。
- 用 `npm pack --ignore-scripts` 生成的包在临时目录复用本地依赖，离线初始化 Codex 入口。模拟用户将投稿目标从 A 改为 B，接受后两项检查通过，原文件仍为 A，直接归档失败。显式改为 B、记录应用结果、检查并标记后，空目标目录使归档失败。移除临时冲突后只重试归档，`list changes`、`show change:venue` 和 `instructions change:venue` 指向同一历史包。决定和正文未变，不能重复决策。
- 另一份提案涉及四个目标，delta 试图修改不存在的主张。预演阻止接受，暂缓后仍可查到，取代后归档。暂缓原因得到保留，四份稳定规格均未改变。
- 按 05 场景 F 做无历史会话只读复核。已归档的 A 到 B 和另一个已接受的 B 到 C 同时存在，严格检查通过。独立会话按已安装入口核对 `manuscript.yaml`、当前决定及历史，识别 B 仍为实际值，C 尚未落实，同一选刊决定无需重问。此项只验证材料判断，未做真实宿主自动执行或正式行为验收。
