# 以原始页面审阅 PDF

## Why

现有可提取文字的 PDF 被转换为文档块，双栏、字形和图表位置会丢失。作者需要核对原稿并能把批注交给 Agent 查证。

## What Changes

- PDF 默认保留真实页面、文字层和图形。其他格式继续使用排版阅读，允许显式关联已核实的 LaTeX 输出。
- 提供翻页、连续滚动、缩放、文字和区域标注，以及带页码的讨论与搜索。
- 扫描页、映射不可靠、文件超限或渲染失败时给出可验证的退路。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `interactive-manuscript-review-workspace` 扩展冻结格式与页面定位证据，保留通用 v2 语义。

## Impact

准备、v2 类型和校验、React 阅读器、离线打包和体积预算。依赖选区和阅读器，新增依赖需另行授权。
