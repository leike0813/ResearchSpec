## MODIFIED Requirements

### Requirement: Reviewer annotates visible document blocks
The reader SHALL provide contents, selectable manuscript and right comment rail. Users SHALL be able to explicitly annotate whole paragraphs, formulas, images and citations or select text in a block, including cells, footnotes, bibliography, code and raw LaTeX. It SHALL preserve unlabelled image identity and nearby context, accept whole inline atoms within a flow and adjacent prose on one source and side, and guide users to split unsupported selections.

#### Scenario: Reviewer selects a sentence
- **WHEN** a reviewer selects a text range inside one paragraph and activates “Add comment”
- **THEN** a draft comment opens for that exact visible range with its block identity, quote, and nearby context

#### Scenario: Reviewer comments on an image
- **WHEN** a reviewer comments on a captionless image as a whole object
- **THEN** the result retains the image identity, placeholder label, and adjacent text for Agent verification

#### Scenario: Selection crosses a boundary
- **WHEN** a selection spans different cells, source files, document sides or a standalone object and surrounding prose
- **THEN** the page does not create a combined annotation and prompts separate comments

#### Scenario: 连续段落
- **WHEN** 从正文段尾划至下一自然段中部，经过完整行内公式或引用
- **THEN** 只生成一条可编辑批注，导出能重建段落边界、两端上下文和中间内容，讨论可定位相同目标

#### Scenario: 篡改跨度
- **WHEN** 引用文本碰巧相同，但范围跳过中间段落、截断原子对象或跨越不可选块
- **THEN** 浏览器与接收端均拒绝该锚点，不截短或挪到邻段

### Requirement: Selection tools follow the active annotation selection
The reader SHALL dismiss pending tools and anchors on cancellation, collapse, clearing or Escape, except that focus transfer to and activation of annotation or discussion controls SHALL retain the valid target through that action.

#### Scenario: Reviewer cancels without annotating
- **WHEN** a reviewer selects text and clicks blank space to cancel the selection
- **THEN** selection tools disappear and no annotation is created

#### Scenario: Reviewer activates the selection tool
- **WHEN** a reviewer selects valid text and activates its annotation tool
- **THEN** the selected range remains available and the annotation is created normally

#### Scenario: 焦点切换
- **WHEN** 鼠标松开或键盘扩选后按 Tab，再用 Enter 激活，原生选区因焦点切换收起
- **THEN** 只打开一个对应编辑器并保留原引用，取消后无空记录

#### Scenario: 新选区取代旧选区
- **WHEN** 快速由甲段改选乙段，或从正文拖出后在外侧松开
- **THEN** 仅可操作最后有效范围，无效选择不沿用甲段，取消后迟到事件不复活工具栏

#### Scenario: 保留在编辑草稿
- **WHEN** 编辑中普通划选其他文字，随后显式进入重选并确认新范围
- **THEN** 普通划选不改写草稿，重选成功保留内容，放弃重选保留原目标

## ADDED Requirements

### Requirement: Selection action placement follows the active end
The reader SHALL position actions by the visible moving end of the selection, keep them accessible after layout changes and avoid blocking native selection adjustment.

#### Scenario: 反向跨行
- **WHEN** 从第六行向上选到第二行，随后改变栏宽或缩放
- **THEN** 按钮靠近第二行的实际结束点，避开工具栏与屏幕边缘，批注引用仍按文档顺序

#### Scenario: 滚出视口
- **WHEN** 选区离开阅读视口又返回，期间未取消选择
- **THEN** 离屏时不留下悬空操作，返回后能继续对原选区操作

#### Scenario: 触屏或笔调整范围
- **WHEN** 长按后移动系统手柄，系统菜单占据选区附近
- **THEN** 可以完成调整并使用无遮挡的操作入口，只有最终有效范围被采用

#### Scenario: 字体回退后重新定位
- **WHEN** 在缺少首选字体的电脑反向选择多行正文，保底字体就绪后换行改变
- **THEN** 操作仍指向原范围并靠近实际端点，激活只生成一次批注，不调用 Agent
