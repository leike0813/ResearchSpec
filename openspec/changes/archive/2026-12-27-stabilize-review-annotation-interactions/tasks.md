# 稳定划选与批注操作 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 定位触发故障

- [x] 1.1 复现宽屏与窄屏、讨论开关、正反向多行、拖出后释放四类路径，在 review-session-browser 用真实输入留下能区分消失、错位和激活失败的记录。
- [x] 1.2 确认键盘扩选和按钮获焦时的事件顺序，记录可复现条件。触屏手柄真机验收已免除。

## 2. 稳定单段交互

- [x] 2.1 统一 App 与 PaperReader 的候选、提交、取消和清理，验证快速改选只引用最后一处，Esc 后不会重现。
- [x] 2.2 调整 FloatingSelectionBar 的焦点交接和可见端点定位，验证 Tab、Enter、复制、点击讨论、滚动和缩放；回归 Revision Master 单按钮。
- [x] 2.3 处理编辑与重选冲突，验证未完成输入不丢、取消不落空批注、重复激活只创建一项。
- [x] 2.4 在统一原型及真实浏览器复测缺少本机首选字体、延迟加载和系统回退后立即激活，确认引用、焦点和触发次数不变。
- [x] 2.5 在 docs/user/review-workspace.md 说明选择和纠错方式，按说明验证键盘操作。触屏真机验收已免除。

## 3. 扩展连续正文跨度

- [x] 3.1 统一 flow-anchor、v2-contract、v2.ts 与 discussion-target 的跨度判定，在 review-workspace-v2 表测原子、双换行、代理对、边界和伪造正文。
- [x] 3.2 贯通显示、重选、恢复、提交和讨论，验证一条跨段反馈只出现一次，重启后上下文可核对。
- [x] 3.3 用双语、候选、表格、折叠章节和独立图片验证非法跨界的提示与拒收，保留旧同流锚点可读性。
- [x] 3.4 更新 docs/developer/manuscript-annotations.md 和受影响的 AGENTS.md 约束，示例引用能按冻结文本复算。

## 4. 联调验收

- [x] 4.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [x] 4.2 运行下列相关套件和 `openspec validate stabilize-review-annotation-interactions --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-workspace-v2.test.js .test-dist/tests/review-session-browser.test.js .test-dist/tests/review-session.test.js
```

## 施工与复测记录

环境为 Linux、Chrome 159.0.8154.107（无头）、Node 24.12.0。高保真原型只用于对照，未修改。

- 原版宽屏从第六行向上拖至第二行后，按钮仍在第六行下方。松开位置在纸面外、滚动区内时，正文没有收到 mouseup，虽有有效选区却不显示入口。按 Tab 可直接跳至正文标记。键盘扩选后立即切换焦点也可能早于 selectionchange，漏掉最后一个字符。
- 修复后在 1280 和 390 像素视口用 Chrome 输入事件验证反向拖选、改选、拖出释放、键盘扩选及焦点交接。单按钮打开编辑器，双按钮可切至讨论。另测 Ctrl+C 未被拦截、离屏隐藏与返回、点击缩放后引用不变。原型与阅读器分别模拟缺少首选字体、系统回退及随后加载本地字体，激活一次均保留原引用。
- 跨段重选取消及确认、重启后恢复两处高亮和一张对应卡片、提交与讨论均按冻结正文核对。浏览器拒绝跨标题、单元格、图片、原译文及候选两侧并提示分开批注。折叠目录只隐藏目录项，正文仍有标题边界。候选稿单栏阅读可跨相邻正文段，对照模式不跨越中间另一侧。
- 按用户决定，1.2 与 2.5 免除触屏真机验收。模拟触摸长按未唤起系统选词，程序调整范围后通过模拟触摸点按边缘入口，得到最终 43 个字符。未实测系统选区手柄、原生菜单遮挡和实体触控笔。
- 回退时仅停用通用阅读器新建跨段选区，保留跨度读取、校验与原始草稿。页面不可用时沿用对话审阅。
- `pnpm check`、`pnpm review-workspace:check`、7 份发行副本逐字节比较、`node review-workspace/index.check.mjs`、OpenSpec 严格校验和 `git diff --check` 均通过。上述三套测试加 review-formats、review-workspace 和 revision-master-workspace，在 `REQUIRE_REVIEW_BROWSER=1` 下共 63 项通过，0 项失败，2 项因未设置 `REVIEW_TEST_LAN_ADDRESS` 跳过。浏览器套件全部执行。
