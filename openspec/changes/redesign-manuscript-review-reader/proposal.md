# 让长文更容易阅读和定位

## Why

论文在长时间审阅中需要稳定的行宽、字形和阅读位置。现有正文继承界面字体，已有搜索和主题不足以表达稿件自身的排版。

## What Changes

- 先用同一篇论文的三版样稿制作一个高保真、可交互的工作台原型，串起九项变更。确认后再实施正式界面。原型交付在 `.od-work/redesign-manuscript-review-reader/index.html`，设计任务书与截图同目录。
- 传统学术排版为默认，保留舒适阅读和中文学位论文预设。项目随包提供一套推荐正文字体作离线保底，所有预设共用固定字体栈，现阶段不提供字体切换，也不按稿件加工字体。
- 区分连续纸张、窄屏连续阅读和后续 PDF 原稿，打通阅读、审阅、目录、搜索、图表与引用导航。
- 让批注能与段落对齐，也能紧凑浏览。保存阅读位置、书签和个人检查进度。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `interactive-manuscript-review-workspace` 新增排版、视图切换、导航、个人检查和批注定位行为。

## Impact

通用阅读器、样式、浏览器偏好、构建脚本、字体许可和发行包验证。原型位于 `.od-work/redesign-manuscript-review-reader/`，可先做，正式阅读器复用稳定选区。原稿 PDF、版本和网络协议由各自变更验收。
