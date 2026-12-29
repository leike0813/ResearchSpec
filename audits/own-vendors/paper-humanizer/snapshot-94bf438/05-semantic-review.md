# Paper-Humanizer 94bf438 语义复核

以 snapshot-84eb2ed 为基线，核对本地和远端相同的三个新提交。完整来源和提取路径见 02-ingestion.md，发布包与交付文件见 03-conversion.md。

| 来源 | 生成包及判定 |
|---|---|
| PH-CAP-03 与 PH-KP-01 的体裁和语境诊断 | generation-humanization-reference/SKILL.md 保留段落功能、引用归属、限定条件与作者语气。保留 43 项分类，示例仅用于识别写法。 |
| agents/review.md 的 paragraph_edit | check-paper-humanization-review/SKILL.md 将问题定位到原稿片段，按项目已有 item_id、preservation_constraints 记录操作。审阅不改稿。 |
| agents/full.md 第 5 节与 scripts/document_pipeline.py | transform-paper-humanization-revision 使用原文提取和批准范围。prepare_humanization_plan.py 仅重放 include 项，pending 拒绝执行，跨节移动要求明确许可。 |
| PH-CAP-05 与 full_workflow.py 的 check_candidate | check-paper-humanization-verification 对同一份计划重放，核对来源与结构，重新解析措辞改动，拒绝新增受保护语法、段落边界变化和未批准的换序。只有段落授权时拒绝额外改字。语义等价仍需逐处判断。 |

完整工作流脚本只作提取依据。图 0.2.0 将同一 review 输出绑定到执行与验证，批准和验收保留在 Gate 和 Decision。浏览器显示计划并保存建议，不替代批准。旧运行的冻结图不新增绑定，缺少计划时停止验证。

PH-KP-04 的「跨节移动须经明确批准」进入 hooks/paper-humanizer/guard.md。inject.cjs 和 LICENSE 不变，发布器只提供写作提示。宿主配置不随来源快照交付。

## 审阅工作区复核（2026-12-25）

`check-paper-humanization-review` 和 `transform-paper-humanization-revision` 的 `review-workspace/index.html` 均与共享页面逐字节一致。两份 `SKILL.md` 在 `review_ready.discussion` 为真时使用 `--wait-discussion` 接收问题与提交回执。对照 `agents/review.md` 的 `paragraph_edit` 和 `agents/full.md` 的执行范围，判定为 adapted。讨论只供参考，用户明确提交的反馈才进入审阅结果，修订仍须遵守已批准的计划和原文保护要求。

## 审阅工作区复核（2026-12-28）

两个通用审阅页替换为带全屏图件批注画布的共享模板，`review-workspace/index.html` 与根模板逐字节一致。画布、图形组合与视觉证据包只处理用户提交的批注内容，仍不写稿件、`researchspec/`、Gate 或 Decision；对照既有审阅与修订职责，判定为 adapted。`revision-master.html` 只随共享样式令牌更新，保持纯审阅且无图件画布。

## 共享模板复核（2026-12-29）

对照 `authoring/paper-humanizer/capabilities/01_review_workflow.md` 的 “Establish the review contract” 和 `04_revision_execution.md` 的 “Execute the approved plan”，核对 `check-paper-humanization-review` 与 `transform-paper-humanization-revision`。两包仍要求冻结来源、核对方案和候选稿，审批留给图中的 Gate。原两份页面与框架 `review-workspace/index.html` 逐字节相同。改由框架提供页面及摘要，判定为 adapted。提取件、重放脚本和写作保护钩子未改。

## 结论

declared-fit-with-notes。四个包通过提取、重放和浏览器契约复核。没有验证真实宿主加载。
