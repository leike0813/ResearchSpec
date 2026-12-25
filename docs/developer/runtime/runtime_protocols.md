# CLI 与运行时协议

![当前控制面与权威边界](diagrams/rendered/system-architecture.svg)

## 1. 协议

在已初始化项目中开始研究时，先读取 `status --json` 和可用的项目概览，按需核对材料后再选择能力。

```text
status + RESEARCH.md + relevant materials
  ├─ related unfinished run -> instructions <exact selector>
  ├─ bounded task -> list procedures -> show -> instructions procedure:<id>
  └─ full workflow or controls -> instructions profile:<id> -> confirm -> start
graph -> status -> instructions <selector> -> start / decide / advance -> status
```

路由由 Navigate 按交付范围判断。完整流程优先推荐实际可用的图，跨会话或多个普通能力交接可保持
standalone。模糊、跨能力和完整请求查路由参考，纯命令入口查 CLI 目录。中途进入只用 profile 暴露的
切片，重验绑定，不制造上游节点。按[用户使用模型](../../user/usage-model.md)说明入口和代价。
拒绝或材料不足时只做获准的独立部分。停止时保留原状态，普通文件和项目变更都不能替代待决控制。
已完成或无关的 Run 不抢占。正式控制、并行汇合、子流程、修订轮次和审计状态由图提供。

Procedure 发现和 `instructions` 都只读。Standalone packet 禁止工作流写入。主 Agent 核实成果后
才局部更新用户研究记录，写前重读目标，保留用户修改。

Graph packet 包含已解析输入、handoff 约束和精确 advance selector。
入口摘要按首节点可达范围列出正式控制。明确声明的中途子流程从根 handoff 的输入区接收切片外
生产者原本提供的角色，启动子流程时重验文件。计划输出不能充当这些输入。切片外的前置 Gate
不产生通过记录，已有失败和切片内的控制继续生效。普通能力仍按 manifest 约束输入来源。
`start profile:` 在根 entry summary 获得确认后创建 run。
`start node:` 启动冻结图已经授权的 child，不重复索取 run-level 确认。`decide` 记录 formal
Gate、graph Decision、override 或 change decision；`advance` 单独验证 profile 与 owning files
后推进。成功决定不会隐式 advance。

`status --json` 保留既有诊断、退出码与 JSON envelope，并在 `data.research_context.overview` 和
`data.research_context.history` 分别返回 `present`、`missing` 或 `unavailable`。它只检查已解析
项目根中两个固定文件的元数据。不可读、链接或类型异常均返回 `unavailable`。
这两个字段不含文档正文或路径，也不代表内容正确或获准修改。

`instructions` 只返回稿件格式选择、handoff renderer 元数据和 Quarto 探测要求，不执行 Quarto。
Navigate 或 `academic-paper` 在写作 intake、QMD 写作/恢复和 format 前按时机执行只读
`quarto --version`；`status`、`check`、`doctor`、`init` 不探测。根 start 可以保存 delivery
snapshot 和 probe summary；带 delivery requirement 的 format child 可在自己的 start 输入中记录
最新 snapshot。QMD 且 probe 不是 `available` 时只阻塞该节点。

![一次 graph run 的控制循环](diagrams/rendered/runtime-control-loop.svg)

## 2. Boundary files

两种激活模式的 schema `"1"` packet 都提供可选的 `file_guidance`。它与 Navigate 共用
`src/procedures/file-guidance.ts` 中的优先级、用途与位置建议和例外。该字段独立于
`procedure.content_sha256` 和 `authority`。目录名不决定角色、授权或完成状态。

主 Agent 在写入前确认受保护输入、可修改范围与交付位置。普通工作可通过 `material_bindings`
明确交换文件。输出在 `instructions` 时按计划路径检查，在 `check` 时才核实文件可读性。
图节点根据冻结定义、解析输入、生产者和轮次提交实际输出。所属 run 的 handoff 记录边界交换的
role、type、path、purpose、来源或消费者和适用格式。不同轮次不按同名角色同步路径。

## 3. Gate 与 change

Formal Gate findings 由 Verify 准备，verdict 由人确认并追加到 owning node。Failed-Gate
override 嵌在同一 Gate 下。Graph branch choice 写入 owning node；高影响 stable-spec 变化使用
project change，普通探索不进入 Decision。

![Project change 生命周期](diagrams/rendered/contract-change-lifecycle.svg)

Project change 的 accepted 与 applied 分开。ARSU revision patch 是外部无状态 contract；可选 helper
只根据显式 paths 应用，并在失败时不产生 partial output。

## 4. 恢复与失败

先取 `status --json` 并读根 `RESEARCH.md`，根据请求核对相关稳定规格、就地 README 或等效报告及实际材料。
按需检索 `RESEARCH-HISTORY.md`。概览缺失时从项目说明和相关材料定位，无需遍历全库、迁移旧笔记、
注册任务或创建 graph。文档内容不授予额外权限。

未完成的相关 run 通过状态和精确节点指令恢复。已完成的历史 run 不阻止新的普通工作。
遇到差异先核对材料，能确定就报告并继续。任务身份、必需输入或下一步仍不明确时只问一个有针对性
的问题。缺失材料只阻塞依赖它的工作。`doctor`
只读报告损坏 owner、unsafe path 和 generated drift，不重建研究语义。非 schema `"2"` workspace
保持不变。
