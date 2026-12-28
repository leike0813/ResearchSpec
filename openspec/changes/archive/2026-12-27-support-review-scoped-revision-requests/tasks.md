# 从讨论请求一次局部改稿 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 请求交接

- [x] 1.1 在主机协调与网页消息中分离普通提问和单处请求，验证错误快照、伪造授权、路径、超限、冲突 ID 和撤销事件均不触发写入。
- [x] 1.2 明确等待、报告状态和失效处理，验证请求与回执共存时不推进原游标，旧回复不能修改新请求。同步开发指南的事件和错误示例。

## 2. 主机执行边界

- [x] 2.1 更新 src/manuscript-guidance.ts 和实际指令生成来源，逐例走查本机确认、拒绝、无答复、范围改变、来源漂移以及已撤销后的处理。
- [x] 2.2 对照 src/arsu-converter/revision/contract.ts 检查转换器投影及 revision_patch_protocol.md 的版本说明；不直接修改生成件。用真实结构的 2.0 样例验证缺路线图、非法映射、基线不符不能改稿。
- [x] 2.3 在受控临时稿件演练已批准的单处替换、原件保护和范围外核验，模拟已写未回复与发布失败，确认只恢复必要步骤。
- [x] 2.4 更新 AGENTS.md 与 docs/user/usage-model.md，核对稳定主张变更、Gate、Decision 和用户授权仍走原有流程，不能将讨论变成审批。

## 3. 浏览器路径

- [x] 3.1 实现局部预览、转批注、请求、取消和状态反馈，在浏览器验证普通建议不会自动发请求，未启用时仍可批注。
- [x] 3.2 在 docs/user/review-workspace.md 描述 A/B 分工并实测单次主机确认、暂不发布、明确发布和新稿核对，确认没有伪造的正式评论或自动解决。
- [x] 3.3 按统一原型演练同稿不同来源、旧授权和中断重试，核实未经确认不会写入，发布后仅稿件身份延续，工作区与授权各自遵守原边界。

## 4. 联调验收

- [x] 4.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [x] 4.2 运行下列相关套件和 `openspec validate support-review-scoped-revision-requests --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-session.test.js .test-dist/tests/review-session-browser.test.js .test-dist/tests/manuscript-annotation.test.js
```

## 2026-12-27 验收记录

在 Linux x86_64、Node v24.12.0、Chrome 159.0.8154.107 下，使用临时工程和本机审阅监听器。主机人的决定由测试模拟，实际调用主机协调端、准备工具和发布命令。未使用真人双机或真实模型改稿。

- `tests/review-session-browser.test.ts` 在 390px 下从两处引用选择附加引文，查看差异后才发起请求，取消后另存批注。提交结果只有显式保存的批注。原有 1280px 选区、离线及 Revision Master 路径通过。
- `tests/review-session.test.ts` 覆盖伪造授权或命令、错误来源、字段超限、冲突和重发、回执优先、取消、拒绝、源缺失及模拟 LAN 撤销。未收到主机决定时不执行。旧 ID 不能处理后续请求。
- `tests/review-rounds.test.ts` 在真实临时 Markdown 上模拟确认一处重复词修正。目标占用时拒绝，另存后比对原件与完整副本。模拟写后丢失报告，重复执行返回 `changed=false`。核实后可暂不发布。同稿错误入口即使把正确产物当作附加来源也无法发布。显式发布正确新稿后稿件身份延续，工作区更新，旧通道失效，无虚构意见或回执。原系列测试覆盖真实意见回传、重新核对和显式结论。
- `tests/manuscript-annotation.test.ts` 使用 2.0 样例核查内置校验与独立脚本。缺路线图、非法映射、旧基线等负例不改原稿，也不生成目标和报告。转换器 PATCH-003 修正后，锚点检查、投影校验及幂等检查通过。
- `pnpm exec tsc -p tsconfig.test.json` 后以 `REQUIRE_REVIEW_BROWSER=1` 运行 review-comparison、review-rounds、review-formats、review-workspace-v2、review-session、review-workspace、review-session-browser、revision-master-workspace、procedures、manuscript-annotation，共 101 项，99 通过，0 失败。未设置 `REVIEW_TEST_LAN_ADDRESS`，通用与 Revision Master 两个真实网卡重启用例跳过。
- 使用项目构建脚本在临时目录生成，核对主模板与四份通用副本。通过 `pnpm check`、`pnpm review-workspace:check`、`node review-workspace/index.check.mjs`、变更文件 ESLint、离线 npm 包解包后的指令和同稿接续检查、`git diff --check` 与 OpenSpec 严格校验。

退路为停止受理新请求，保留批注和既有发布。先核对在途产物、目标位置与实际差异。无法确认的写入暂停并请主机作者核实。确认写入成功后只补回报或重试发布，旧授权不重放。
