# 稳定划选与批注操作 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 定位触发故障

- [ ] 1.1 复现宽屏与窄屏、讨论开关、正反向多行、拖出后释放四类路径，在 review-session-browser 用真实输入留下能区分消失、错位和激活失败的记录。
- [ ] 1.2 确认键盘扩选、触屏手柄和按钮获焦时的事件顺序，记录可复现条件；未复现的假设不写成根因。

## 2. 稳定单段交互

- [ ] 2.1 统一 App 与 PaperReader 的候选、提交、取消和清理，验证快速改选只引用最后一处，Esc 后不会重现。
- [ ] 2.2 调整 FloatingSelectionBar 的焦点交接和可见端点定位，验证 Tab、Enter、复制、点击讨论、滚动和缩放；回归 Revision Master 单按钮。
- [ ] 2.3 处理编辑与重选冲突，验证未完成输入不丢、取消不落空批注、重复激活只创建一项。
- [ ] 2.4 在统一原型及真实浏览器复测缺少本机首选字体、延迟加载和系统回退后立即激活，确认引用、焦点和触发次数不变。
- [ ] 2.5 在 docs/user/review-workspace.md 说明选择和纠错方式，按说明用键盘与触屏各走一遍。

## 3. 扩展连续正文跨度

- [ ] 3.1 统一 flow-anchor、v2-contract、v2.ts 与 discussion-target 的跨度判定，在 review-workspace-v2 表测原子、双换行、代理对、边界和伪造正文。
- [ ] 3.2 贯通显示、重选、恢复、提交和讨论，验证一条跨段反馈只出现一次，重启后上下文可核对。
- [ ] 3.3 用双语、候选、表格、折叠章节和独立图片验证非法跨界的提示与拒收，保留旧同流锚点可读性。
- [ ] 3.4 更新 docs/developer/manuscript-annotations.md 和受影响的 AGENTS.md 约束，示例引用能按冻结文本复算。

## 4. 联调验收

- [ ] 4.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [ ] 4.2 运行下列相关套件和 `openspec validate stabilize-review-annotation-interactions --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-workspace-v2.test.js .test-dist/tests/review-session-browser.test.js .test-dist/tests/review-session.test.js
```
