# 从讨论请求一次局部改稿 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 请求交接

- [ ] 1.1 在主机协调与网页消息中分离普通提问和单处请求，验证错误快照、伪造授权、路径、超限、冲突 ID 和撤销事件均不触发写入。
- [ ] 1.2 明确等待、报告状态和失效处理，验证请求与回执共存时不推进原游标，旧回复不能修改新请求。同步开发指南的事件和错误示例。

## 2. 主机执行边界

- [ ] 2.1 更新 src/manuscript-guidance.ts 和实际指令生成来源，逐例走查本机确认、拒绝、无答复、范围改变、来源漂移以及已撤销后的处理。
- [ ] 2.2 对照 src/arsu-converter/revision/contract.ts 检查转换器投影及 revision_patch_protocol.md 的版本说明；不直接修改生成件。用真实结构的 2.0 样例验证缺路线图、非法映射、基线不符不能改稿。
- [ ] 2.3 在受控临时稿件演练已批准的单处替换、原件保护和范围外核验，模拟已写未回复与发布失败，确认只恢复必要步骤。
- [ ] 2.4 更新 AGENTS.md 与 docs/user/usage-model.md，核对稳定主张变更、Gate、Decision 和用户授权仍走原有流程，不能将讨论变成审批。

## 3. 浏览器路径

- [ ] 3.1 实现局部预览、转批注、请求、取消和状态反馈，在浏览器验证普通建议不会自动发请求，未启用时仍可批注。
- [ ] 3.2 在 docs/user/review-workspace.md 描述 A/B 分工并实测单次主机确认、暂不发布、明确发布和新稿核对，确认没有伪造的正式评论或自动解决。
- [ ] 3.3 按统一原型演练同稿不同来源、旧授权和中断重试，核实未经确认不会写入，发布后仅稿件身份延续，工作区与授权各自遵守原边界。

## 4. 联调验收

- [ ] 4.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [ ] 4.2 运行下列相关套件和 `openspec validate support-review-scoped-revision-requests --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-session.test.js .test-dist/tests/review-session-browser.test.js .test-dist/tests/manuscript-annotation.test.js
```
