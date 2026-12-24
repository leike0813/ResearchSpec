# 核心运行模型

![ResearchSpec 与 ARSU 当前架构](diagrams/rendered/system-architecture.svg)

## 1. 文件 owner

四份 stable specs 保存已确认的研究承诺。graph profiles 定义能力执行图，每个 run 保存 frozen graph 与 lifecycle。
node instance 记录状态、Gate attempts 和 Decisions。handoff 声明边界 input/output role/path。
project change 记录对已有承诺的实质修改、用户决定与应用结果，归档后保留原有身份。

论文、报告、评审、图表和数据保存在项目内、`researchspec/` 外，跨 run 使用时通过 handoff 声明。

用户可编辑根 `RESEARCH.md` 中的现状和材料入口，按需在 `RESEARCH-HISTORY.md` 保留重要事件及依据。
材料旁的 README 或等效报告用于交接工作细节。CLI 不从这些文档推导流程状态，也不修改正文。

## 2. 派生视图

Status、list、show、history、parent/child summaries 和 frontier 均通过扫描当前 files 得到。Child
control 的 parent reference 是唯一关系事实；不会持久化 children list 或全局 index。
`status --json` 的 `data.research_context.overview` 与 `data.research_context.history` 分别给出
`present`、`missing` 或 `unavailable`，只检查安全文件元数据，不读取正文或凭此授权流程。

## 3. Agent 边界

Capability producer 交付语义文件。主 Agent 验证路径、证据与限制后，按需更新普通工作和正式流程共享的
研究上下文。worker 只返回结果。ResearchSpec CLI 独占 run/node 写入权，Companion 将用户决定交给
对应的治理操作。Plugin 和 Adapter 只能把工作结果返回原 producer。

## 4. 两层 spec-driven 治理

![仓库治理与研究工作区](diagrams/rendered/two-level-openspec-model.svg)

仓库的 `openspec/changes` 管理 ResearchSpec 产品变更；用户 workspace 的
`researchspec/changes` 管理研究语义变更。两者都区分 current/proposed，但没有共享 runtime。
