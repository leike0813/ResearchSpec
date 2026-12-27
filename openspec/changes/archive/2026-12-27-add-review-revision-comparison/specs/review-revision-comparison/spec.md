## Purpose

让个人作者在同一任务的多个已发布稿件之间核查真实改动，按意见回看修改前后内容，并在对齐不确定、证据不足或文件不可用时保留独立判断。

## ADDED Requirements

### Requirement: Inspect two published editions
The author SHALL be able to choose two distinct editions explicitly shared for the current review, see their identities and order, and alternate between all material and changed regions in side-by-side or inline views.

#### Scenario: 跨轮对照
- **WHEN** 从第三稿选择第一稿与第三稿，切换到仅看修改再交换方向
- **THEN** 增删方向、页侧和上下文随选择更新，可展开未改段并逐项跳转，保留当前稿位置与草稿

#### Scenario: 权限和边界
- **WHEN** 请求其他任务、未分享、已失效或无法校验的版本
- **THEN** 不得返回该内容，提示可用范围并允许继续当前审阅，不能通过路径参数访问任意文件

#### Scenario: 双语与候选
- **WHEN** 某版本已经具有原译文或底稿与候选两侧
- **THEN** 明确选择对应侧并保留语言与版本，无法配对时按独立稿件阅读，不将候选标为已接受

#### Scenario: 对比计算无需模型
- **WHEN** 同稿存在两条系列，作者在其中一条切换版本并查看仅变化内容
- **THEN** 只提供当前系列获授权的两版，程序独立完成对齐和统计，未请求讨论时不联系 Agent

### Requirement: Differences derive from frozen evidence
Differences SHALL be derived from the actual frozen pair, distinguish added, deleted, changed, unchanged and uncertain regions and remain readable without color. No computed match SHALL relocate a comment or resolve an issue.

#### Scenario: 正文拆分或重复
- **WHEN** 段落移动、拆分、合并、重复出现或含行内公式和引文
- **THEN** 可靠处高亮短语，存疑处呈现完整前后文及不确定性，不丢失文字或打散原子对象

#### Scenario: 图表与大稿
- **WHEN** 出现只改图片、表格、扫描页或超过精细比较预算的章节
- **THEN** 提供对象或页面并列及可见的降级原因，不能把不可比内容列为无变化

#### Scenario: 说明与事实不符
- **WHEN** 核查某条声称修改的意见，当前所选版本对与其证据不一致
- **THEN** 可直达该答复实际引用的两版位置，原文相同时明确显示未改，保留处理解释并允许退回

### Requirement: History is read only
Only the active edition SHALL accept new feedback. An assessment SHALL always target the active response through the normal explicit submission path.

#### Scenario: 回到当前稿
- **WHEN** 窄屏或键盘用户从历史对比继续批注或讨论
- **THEN** 历史侧不能改写或提交，返回当前稿时恢复原侧、筛选和阅读点，不用旧坐标创建新批注
