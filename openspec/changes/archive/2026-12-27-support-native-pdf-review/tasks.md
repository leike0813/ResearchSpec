# 以原始页面审阅 PDF · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 验证渲染路径

- [x] 1.1 用可公开合成的双栏、旋转、混合扫描、CJK 和长 PDF 比较现有 Poppler 方案与原页，记录选择偏差、放大清晰度、资源量和提交预算。
- [x] 1.2 在开发指南记录主路径、失败退路和依赖决策。若确需 PDF.js，先获安装许可并验证许可、离线 worker 与 CSP 后再采用。

## 2. 准备和证据

- [x] 2.1 扩展 formats.ts、prepare.ts 及准备入口的页面清单和显式关联输入，review-formats 验证页序、错误页提示和无自动编译。
- [x] 2.2 同步 v2.ts、浏览器类型及校验，验证矩形和文本范围双向转换、错页、裁切、旋转、越界与篡改拒绝。
- [x] 2.3 按展示和提交分离资源，测试超预算提前提示、仅 JSON 退路、离线嵌入及安全策略；更新 docs/developer/manuscript-annotations.md。

## 3. 阅读与批注

- [x] 3.1 在阅读器接入可视页渲染和文字层，检查适宽、整页、100%、跳页、全文检索、恢复焦点及邻页缓存回收。
- [x] 3.2 贯通跨行文字、扫描页区域、图形、讨论、恢复和结果校验，浏览器验证重绘后仍定位同页，顺序不明时提示分开选择。
- [x] 3.3 更新 docs/user/review-workspace.md 与使用模型，分别以 PDF、显式对应 LaTeX、普通 Markdown 验证默认打开方式与降级提示。
- [x] 3.4 在统一原型的同稿双格式样例上换用真实 PDF，验证另一台电脑缺首选字体时原稿页与重排稿的标注仍各自准确，且转换不调用模型。

## 4. 联调验收

- [x] 4.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [x] 4.2 运行下列相关套件和 `openspec validate support-native-pdf-review --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-formats.test.js .test-dist/tests/review-workspace-v2.test.js .test-dist/tests/review-session.test.js .test-dist/tests/review-session-browser.test.js
```

## 本轮验收记录

Linux、Node 24.12.0、Chrome 159.0.8154.107 无头模式。五份合成 PDF 的测量、资源上限及失败退路见 `docs/developer/manuscript-annotations.md`。

- 原页与重排页共用本地 Poppler 工具链。确认显式关联的 LaTeX 默认打开排版稿，可切换到对应 PDF 再返回。模拟仅有 pdftotext 时保留两段正文并报告缺少 pdfinfo。
- 百页稿实测跨行拖选后引文保留空格和换行，100%、整页、适宽下均高亮 9 个词。键盘跳至第 50 页后第一页高亮节点已卸载，返回第一页恢复 9 个词。搜索定位到第 76 页，切换整页后仍停在该命中位置。
- `pnpm check`、`pnpm review-workspace:check`、`node review-workspace/index.check.mjs`、`git diff --check` 通过。临时目录构建后同步发行模板、副本、清单和注册表。离线 npm 包解包后验证目录、PDF 准备、内嵌 HTML、稿件延续和结果往返。
- 使用 `REQUIRE_REVIEW_BROWSER=1` 运行指定套件及 review-workspace、revision-master-workspace、procedures。85 项中 83 项通过，未配置 `REVIEW_TEST_LAN_ADDRESS`，两个私网重启测试跳过。附加 ESLint 检查中 `flow-span.ts` 既有非空断言仍报错，其余改动文件通过。
- 3.4 仅在单机切换过真实双格式样稿。另一台缺少首选字体的电脑、其他浏览器与操作系统未实测。
