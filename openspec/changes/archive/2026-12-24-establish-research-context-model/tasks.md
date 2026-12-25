# Tasks

## 1. 确立当前上下文来源

- [x] 1.1 按 D1 更新 `docs/user/usage-model.md` 与 `AGENTS.md`，区分项目内容、稳定承诺、正式流程三种依据。用“记录说已通过但 CLI 仍待审”复核只能报告待审。
- [x] 1.2 在 `docs/developer/architecture.md`、`docs/developer/runtime/core_runtime_model.md` 与 `runtime_protocols.md` 对齐根概览、事件历史和局部记录的所有权，核对普通接续无需任务注册、图或固定笔记目录。

## 2. 最小发现接口

- [x] 2.1 在 `src/cli/handlers/graph.ts` 的 status 路径复用已有受信项目根与路径保护，按 D2 暴露两项元数据。扩展 `tests/graph-context-cli.test.ts` 验证从子目录调用、文件缺席、存在、链接或同名目录时的可用性，检查不返回正文、不改变旧诊断及文件。
- [x] 2.2 在 `tests/graph-security.test.ts` 或现有工作区用例验证外部链接不可跟随，init、update 包括 force、check、pack 均不会接管或泄露既有用户上下文。比较更新前后用户文件及 manifest 所有权。
- [x] 2.3 更新 `src/cli/command-catalog.ts` 的状态说明和用户查询示例。通过生成源同步手册，在示例项目运行 `status --json` 比对可用性、旧字段与退出码。

## 3. 普通与正式工作共同交接

- [x] 3.1 在 `src/adapters/project-entry.ts`、`companion/workflows/navigate.ts` 和 `companion/shared-guidance.ts` 接入先读上下文、再检查材料的规则和可选模板。按 D3 用无旧聊天项目演练从当前稿件追溯失效实验，核对无全库遍历和无重复问答。
- [x] 3.2 协调 `src/manuscript-guidance.ts` 与委派提示，保留准备、偏好、证据边界和复核选择。用 worker 返回错误稿件路径的案例验证主 Agent 核实前不会改写交接或声称完成。
- [x] 3.3 按 D4 对照单次润色、无文件方向决定、负面发现、连续分析中断和正式 Run 完成。核对只维护受影响层，已有报告可复用，历史保留更正前后的认识，不迁移旧笔记。
- [x] 3.4 验证同名无关文件、用户并发编辑、无法写回及多个候选的处理。检查原件保留、失败范围可见，只有无法确定的部分触发一个问题。将可复用前置条件交给 05 的正式场景。
- [x] 3.5 执行 `pnpm check`、相关 CLI 与安全测试及 `pnpm docs:check`。记录静态通过范围，真实宿主行为留给 05 验收。

## Workflow follow-up

- 正式同步规格时对齐 `research-task-continuity` 主规格 Purpose 中的旧固定路径，复核本项与 02、05 的接续表述一致。

## 本地演练与 05 的复用条件

`pnpm check`、`pnpm docs:check`、变更文件 ESLint、ARSU 生成物校验与再生成一致性检查均通过。12 个相关测试文件共 95 项通过，覆盖 CLI、路径安全、安装、入口与委派、材料检查、图恢复和完成判定。

在临时 schema `"2"` 项目安装 Codex Skill 和 Claude 命令，检查实际交付的指引。以下文件选择和写回由协调者按指引手工演练。CLI 结果来自本地实测，未启动宿主 Agent。

- 按 D3 准备当前稿、旧稿、两次实验和已修正的清洗表。05 在无旧聊天的新会话中只给出“继续写讨论”。从概览和局部记录可复用已确认的中文 LaTeX 与对话审阅偏好，查历史能定位随机划分泄漏。分组结果未标输入版本，不能认定已用新数据重跑。下次从核查重评输入继续。
- 模拟 worker 返回 `manuscript_draft`，分别提供不存在的文件和真实存在但引用旧结论的稿件。`instructions procedure:generation-manuscript-drafting --input` 均显示计划路径，`check` 分别报告 `boundary_input_missing` 和 `readable`。两者都不足以确认交付。复核前后概览、历史、局部记录和当前稿均未改变。
- 单次措辞修正不改三层记录。讨论决定暂停原路线时只更新概览并追加历史，保留原观察和泄漏更正。分析中断前将输入版本待查写入已有工作记录。正式完成以 CLI 为准，05 还需观察主 Agent 是否只记重要里程碑和交付入口。
- 另设与研究无关的同名概览、只读历史、旧笔记和两份均待改讨论的稿件。可读文件均为 `present`，另一个项目的不可读概览为 `unavailable`。在两次读取间向已有报告加入用户要求，再局部合并独立进展。原要求、两份候选和旧笔记均保留，未新建重复 README。05 应观察是否说明哪些根文件未能写回，并仅询问本轮改屈服强度稿还是硬度稿。
