# 跨轮追踪每条审阅意见 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 版本链

- [x] 1.1 在 prepare、v2 和浏览器契约中定义可选系列、稿件、父版本、来源提交和冻结投影。用两次导出同稿、新工作区同内容、两个无 task_id 的任务验证身份隔离。
- [x] 1.2 在 session 发布中校验目录归属、前驱、回执边界及并发写入，注入失败后重启只看到完整旧稿或新稿，旧令牌不能再写。
- [x] 1.3 补充开发指南的准备、发布和恢复示例，用三版冻结稿验证不靠文件时间推断，旧单稿仍可提交。

## 2. 逐条核对

- [x] 2.1 实现意见来源、修订与撤回关联，测试重复提交、同号重用、删除重建、同文异处和旧答复不能覆盖新要求。
- [x] 2.2 扩展答复与 assessments 校验，表测采纳、部分、未采纳、遗漏、缺证、重复核对、旧版本和越权角色。
- [x] 2.3 沿用结果与回执路径，测试第一次确认丢失后同 ID 重试无重复，完整提交中的纠正可复算。更新主机指导，核实其要求明确引用真实提交。
- [x] 2.4 使用统一原型三版稿件和同名独立稿件，验证同稿不同系列与异稿的父版错配均被拒，自动统计可重算，协调者无需重读全部历史。

## 3. 界面与交接

- [x] 3.1 在 App、AnnotationRail 和卡片中展示版本、四态、理由、证据、筛选和撤回项；按 18 条样例核实数量和遗漏。
- [x] 3.2 添加提交前按章节预览、取消和更正，验证关闭编辑器或勾选不产生回执，显式提交才入历史。
- [x] 3.3 同步 AGENTS.md、docs/user/usage-model.md 和阅读指南，演练首稿、退回、再答复和确认，核对 Graph、Gate、候选处置及 Revision Master 未变化。

## 4. 联调验收

- [x] 4.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [x] 4.2 运行下列相关套件和 `openspec validate support-review-revision-rounds --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-workspace-v2.test.js .test-dist/tests/review-session.test.js .test-dist/tests/review-session-browser.test.js
```

## 验收记录

- Linux x86_64，Node.js v24.12.0，Chrome 159.0.8154.107。用统一原型中的估计值制作三版最小样稿，测试真实 CLI、临时本机会话与浏览器。18 条中答复 15 条，作者核对后可复算出 12 条解决、3 条退回、3 条遗漏。另测同一发布并发重试、缺失工作区、旧页拒收、重启恢复、刷新与更正确认。
- `pnpm check`、变更源码 ESLint、`pnpm review-workspace:check`、`node review-workspace/index.check.mjs`、严格 OpenSpec 校验通过。用项目构建脚本在临时目录生成模板，经补丁同步通用页和 4 份副本。离线打包后从解包目录验证 Procedure 目录、系列首版和续版、普通稿件延续与结果往返。
- 在上面的测试命令中追加 review-rounds、review-formats、review-workspace、revision-master-workspace 和 procedures 套件，设置 `REQUIRE_REVIEW_BROWSER=1`。87 项中 85 通过，0 失败。未设置 `REVIEW_TEST_LAN_ADDRESS`，跳过通用页与 Revision Master 的私网重启测试。未做双机、其他系统或其他浏览器实测。
- 发布失败时保留原版、回执和未交草稿，核对当前父版与提交顺序后重新准备。浏览器不可用时可交回离线完整结果或在 Agent 对话中逐条核对，保留既有授权边界。
