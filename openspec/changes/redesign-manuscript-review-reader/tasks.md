# 让长文更容易阅读和定位 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 先验证原型

- [ ] 1.1 在 `.od-work/redesign-manuscript-review-reader/` 下制作唯一的工作台交互原型（入口 `index.html`，设计任务书 `brief.md`，参考底稿在 `reference/`），提供一篇三版样稿和同名独立稿，串起设计中的八个场景，核对样稿和原型不进入发行包。
- [ ] 1.2 在 1440、1024、390 CSS 像素宽度演示真实划选、编辑、搜索返回、缩放、布局和差异，验证模拟问答、断线、授权和发布均有明确标识。
- [ ] 1.3 记录桌面、窄屏及关键异常状态的截图和问题（存放于 `.od-work/redesign-manuscript-review-reader/preview-*.png`），核实用户对统一原型的反馈及调整，再移植正式界面。其他变更沿用同一原型。

## 2. 排版与视图

- [ ] 2.1 核实一套现成推荐字体的中文与西文覆盖、版本及分发许可，保留授权材料。在通用模板、离线交付和发行包检查中验证只有一套保底资源，记录压缩与安装体积增量。
- [ ] 2.2 调整构建 CSP、tokens.css 和 v2.css，验证断网且本机无首选字体时确实命中随包字体，加载失败时仍可读。以不同系统检查公式基线、标注、缺字和 200% 缩放。
- [ ] 2.3 逐一核对三种排版及六主题组合使用固定稿件字体栈，没有字体切换或逐稿加工，用户指南说明离线回退和 PDF 原貌的区别。
- [ ] 2.4 调整 App、PaperReader 与现有工具栏，验证适宽、100%、全屏回退、白纸暗界面和窄屏双语无整页横向溢出。
- [ ] 2.5 在 review-session-browser 扩展重排后位置与草稿行为用例，验证切换仍能对同一处批注。同步 docs/user/review-workspace.md 的模式和快捷操作。

## 3. 长文和批注

- [ ] 3.1 复用 TocRail 搜索、目录及 store 索引，验证命中、折叠、图表跳转、引用预览和多次返回落回原侧。
- [ ] 3.2 保存位置、书签及七项个人检查进度，复测关闭存储、换版、不同宽度重开，确保提交里没有偏好数据。
- [ ] 3.3 实现 AnnotationRail 对齐与紧凑切换，覆盖悬停、键盘、重叠和无定位项。用长稿记录滚动时测量范围，确认无全文扫描与循环滚动。
- [ ] 3.4 在使用指南补充导航、检查清单及两种侧栏布局，用无鼠标和减弱动画模式核对能到达目标。

## 4. 联调验收

- [ ] 4.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [ ] 4.2 运行下列相关套件和 `openspec validate redesign-manuscript-review-reader --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-session-browser.test.js .test-dist/tests/review-workspace-v2.test.js
```
