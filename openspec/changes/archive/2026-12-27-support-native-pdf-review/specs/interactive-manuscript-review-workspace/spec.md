## MODIFIED Requirements

### Requirement: Review project manuscript formats
The workspace SHALL accept frozen Markdown, plain text, QMD, HTML, LaTeX files or projects, DOCX and PDF. PDF review SHALL prioritize a frozen page representation. Other inputs SHALL default to reflowable typeset content. Conversion limitations SHALL be visible to the reviewer.

#### Scenario: Rendered manuscript
- **WHEN** a document requires local conversion
- **THEN** the prepared review exposes selectable content or a readable fallback and reports missing conversion prerequisites without running manuscript code

## ADDED Requirements

### Requirement: Frozen PDF pages preserve the original layout
A prepared PDF SHALL open in its original page layout by default when available, with continuous pages, page navigation, actual size, fit width and fit page. The reader SHALL render only retained content and make fallback limitations visible.

#### Scenario: 双栏论文
- **WHEN** 审阅多栏、旋转页面及图表混排稿件，切换页码和缩放
- **THEN** 字体、列、图题及页面方向与冻结件相符，搜索命中落在对应页，跳回后保持位置

#### Scenario: 选择关联稿
- **WHEN** 提供 LaTeX 和已有 PDF
- **THEN** 仅在显式确认对应关系后允许切换，保留各自证据来源，不自动编译，不凭文件名建立映射

#### Scenario: 不可用
- **WHEN** 页面损坏、加密、资源超限、离线渲染组件缺失或准备失败
- **THEN** 明确受影响页和原因，安全时提供已冻结文本或页图，否则报告阻塞，绝不无声缺页或运行嵌入内容

#### Scenario: 同稿 PDF 与重排视图
- **WHEN** 明确关联的 LaTeX 和 PDF 在缺字体的另一台电脑打开
- **THEN** 两者沿用已核实的稿件引用和各自的来源。PDF 保留冻结页字形，重排正文可使用随包保底字体，不将重排位置写入页证据

### Requirement: Page evidence survives review round trips
PDF annotations SHALL retain frozen document identity, page, orientation-aware geometry and available text context. Search, discussion where enabled and exported evidence SHALL refer to the same selection.

#### Scenario: 文本页
- **WHEN** 跨行选择后改变缩放、滚动使页面卸载再返回并提交
- **THEN** 高亮仍贴合相同文字，页码、引用、上下文及范围可在冻结稿复核，切换显示不重复批注

#### Scenario: 扫描与图表
- **WHEN** 对扫描页、图表或不可可靠定位的公式选择区域
- **THEN** 可使用区域和图形标记批注、讨论，保留图像证据，不伪造可搜索文字或源偏移

#### Scenario: 不可靠位置
- **WHEN** 选区跨页或多列且无法确定顺序，或结果携带越界、非有限、错页坐标
- **THEN** 不推断新目标，提示分区选择，非法证据不能提交或接收
