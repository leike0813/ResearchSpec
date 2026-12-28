# 让长文更容易阅读和定位 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 先验证原型

- [x] 1.1 在 `.od-work/redesign-manuscript-review-reader/` 下制作唯一的工作台交互原型（入口 `index.html`，设计任务书 `brief.md`，参考底稿在 `reference/`），提供一篇三版样稿和同名独立稿，串起设计中的八个场景，核对样稿和原型不进入发行包。
- [x] 1.2 在 1440、1024、390 CSS 像素宽度演示真实划选、编辑、搜索返回、缩放、布局和差异，验证模拟问答、断线、授权和发布均有明确标识。
- [x] 1.3 记录桌面、窄屏及关键异常状态的截图和问题（存放于 `.od-work/redesign-manuscript-review-reader/preview-*.png`），核实用户对统一原型的反馈及调整，再移植正式界面。其他变更沿用同一原型。

## 2. 排版与视图

- [x] 2.1 核实一套现成推荐字体的中文与西文覆盖、版本及分发许可，保留授权材料。在通用模板、离线交付和发行包检查中验证只有一套保底资源，记录压缩与安装体积增量。
- [x] 2.2 调整构建 CSP、tokens.css 和 v2.css，验证断网且本机无首选字体时确实命中随包字体，加载失败时仍可读。以不同系统检查公式基线、标注、缺字和 200% 缩放。
- [x] 2.3 逐一核对三种排版及六主题组合使用固定稿件字体栈，没有字体切换或逐稿加工，用户指南说明离线回退和 PDF 原貌的区别。
- [x] 2.4 调整 App、PaperReader 与现有工具栏，验证适宽、100%、全屏回退、白纸暗界面和窄屏双语无整页横向溢出。
- [x] 2.5 在 review-session-browser 扩展重排后位置与草稿行为用例，验证切换仍能对同一处批注。同步 docs/user/review-workspace.md 的模式和快捷操作。

## 3. 长文和批注

- [x] 3.1 复用 TocRail 搜索、目录及 store 索引，验证命中、折叠、图表跳转、引用预览和多次返回落回原侧。
- [x] 3.2 保存位置、书签及七项个人检查进度，复测关闭存储、换版、不同宽度重开，确保提交里没有偏好数据。
- [x] 3.3 实现 AnnotationRail 对齐与紧凑切换，覆盖悬停、键盘、重叠和无定位项。用长稿记录滚动时测量范围，确认无全文扫描与循环滚动。
- [x] 3.4 在使用指南补充导航、检查清单及两种侧栏布局，用无鼠标和减弱动画模式核对能到达目标。

## 4. 联调验收

- [x] 4.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [x] 4.2 运行下列相关套件和 `openspec validate redesign-manuscript-review-reader --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-session-browser.test.js .test-dist/tests/review-workspace-v2.test.js
```

## 2026-12-27 实施与验收记录

环境为 Linux、Chrome 159.0.8154.107（无头）、Node 24.12.0、pnpm 10.13.1。以用户完成并要求实施的统一原型为基准。

- 原型在 1440、1024、390 宽度走查划选、编辑、重选、删除、搜索返回、缩放、对照和模拟状态。修正窄屏正文高度、提示条遮挡和进入对照时章节标题没有对应卡片的问题。对照返回后恢复到原滚动位置 979、1417、1290 px。保留旧截图，补充同目录 `preview-390-body.png`、`preview-390-qa-disconnected.png`、`preview-390-patch-published.png` 和 `preview-390-conflict.png`。模拟结果仅用于界面走查。
- 采用 [Noto Serif SC Regular 2.003](https://github.com/notofonts/noto-cjk/blob/main/Serif/SubsetOTF/SC/NotoSerifSC-Regular.otf)。上游简体中文常规体原始 OTF 只做 Base64 封装。版权及 SIL OFL 1.1 全文见 `LICENSES/NotoSerifSC-OFL.txt`。离线复制通用模板时保留同目录的 `paper-font.css`。会话从同一授权页面下的固定路径提供该样式。Revision Master 不加载该资源。
- 在仅有 DejaVu Sans 的临时 fontconfig 环境打开解包后的离线页，Chrome 的 CSS.getPlatformFontsForNode 返回 NotoSerifSC-Regular，中文样段 32 个字形全部来自随包字体。另测中西文混排、系统补字、移除字体文件时仍可划选。常规环境下对 390 双语稿和 1024 单稿检查 3 种排版 × 6 主题，正文和标题各使用同一字体栈，白纸保持白色。200% 正文缩放无整页横向溢出。禁用全屏 API 后两栏收起。行内公式选区回归通过。
- **2.2 保留待验**。尚未在 Windows 和 macOS 上检查混排、罕见字形、公式基线和 200% 系统显示缩放下的批注位置。上述 Linux 结果仅覆盖本机。允许系统字体回退，精确版面查看原稿 PDF。
- 双语稿中 32 个译文搜索结果依次跳到第 10、19、25 项，再两次返回，焦点、命中序号和滚动位置均恢复到译文侧。验证目录折叠、图表定位、键盘聚焦引用、Esc 关闭和 Tab、Enter 跳转。仅唯一匹配的本地文献可跳转。600 个追加段落的样稿保存书签和个人检查后，换宽度重开原快照恢复目标段落，新快照从顶部开始。禁用存储时提交仍有效，结果按原严格 schema 验证。
- 1440 宽长稿有 156 张定位卡片、1 个未定位项。对齐模式正文滚动到 800 px，记录卡片、块及标记的 getBoundingClientRect 共 19 次，静止再等 500 ms 后计数不变。另加同段重叠项，检查卡片无覆盖、选择菜单可达和独立未定位入口。减弱动画时键盘聚焦只高亮，按 Enter 才滚动。
- 临时目录编译并用 npm pack --offline --ignore-scripts 打包，解包后核对通用模板、唯一字体和许可，未包含原型样稿或能力模板副本。与本轮改动前相同流程的包相比，压缩包从 13,857,939 增至 24,761,437 字节，安装文件合计从 62,875,797 增至 78,398,974 字节。通用 HTML 从 592,401 增至 607,865 字节，独立字体样式 15,501,277 字节。离线入口并发冷启动抽测首次内容绘制约 236 → 524 ms，单次测量仅供参考。初次打开需读取整份样式，会话缓存 24 小时。
- 已按构建脚本生成并同步模板、7 份副本和清单。pnpm check、pnpm review-workspace:check、node review-workspace/index.check.mjs、测试编译、OpenSpec 严格校验和 git diff --check 均通过。解包后验证 Procedure 目录、准备和结果往返。开启 REQUIRE_REVIEW_BROWSER=1 运行 review-formats、review-workspace-v2、review-session、review-workspace、review-session-browser、revision-master-workspace 和 procedures 套件，75 项通过，2 项因未配置 REVIEW_TEST_LAN_ADDRESS 跳过。未进行局域网或触屏真机验收。
