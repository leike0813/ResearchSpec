# Review Revision Rounds Specification

## Purpose

为同一作者保留多次投稿前审阅的版本关系、逐条处理说明和核对结果。作者可以查出意见从何而来、哪些仍未答复、谁确认了解决，以及何时需要继续修改。

## Requirements

### Requirement: Published editions are distinct from submissions
The task SHALL retain an ordered chain of explicitly published frozen editions, individually identifiable complete submissions and validated parent references. Publication SHALL preserve the fixed grant URL and all previous evidence without copying processed notes into the new draft.

#### Scenario: 一稿多交
- **WHEN** 第一稿连续提交两次，再重试第二次，随后发布新稿
- **THEN** 保留两个不可变提交和两个版本，重试不增加记录，第二稿使用独立工作区、草稿和令牌

#### Scenario: 中途失败
- **WHEN** 旧基线、跨任务引用、缺少来源或发布被中断
- **THEN** 拒绝不完整版本，重启可找回最近完整版本与其回执，不能从目录顺序推断版本

#### Scenario: 普通单稿
- **WHEN** 任务未提供版本材料
- **THEN** 原有审阅和提交仍可用，无需补造轮次或历史

#### Scenario: 同稿另开一轮独立审阅
- **WHEN** 作者以同一稿件引用分别创建两条系列，并尝试把另一系列或别稿的版本作为父版本
- **THEN** 稿件引用相同也不能跳过任务、系列、父版和授权检查，分别看到各自版本、意见和回执

### Requirement: Issue dispositions belong to their actors
A submitted issue SHALL start pending. Only an explicit coordinator response tied to a published edition SHALL move it to awaiting review. Only the author's submitted assessment of that response SHALL mark it resolved or requiring rework. These states SHALL remain separate from plan dispositions and workflow decisions.

#### Scenario: 部分采纳
- **WHEN** Agent 说明只处理了一部分或未采纳并说明原因
- **THEN** 显示待确认、原意见、处理范围和依据，用户可退回并注明原因，下一次答复再次待确认

#### Scenario: 遗漏意见
- **WHEN** 18 条中只有 15 条有答复，作者确认其中 12 条并退回 3 条
- **THEN** 显示已解决 12、需再改 3、待处理 3、待确认 0，遗漏项仍可见，所有数量可展开核对

#### Scenario: 历史不被覆盖
- **WHEN** 同一意见在后续完整提交中改文或移除
- **THEN** 保留原记录并标明修订或撤回，旧答复不自动套用到新要求，撤回不计作解决

### Requirement: Review handoff is independently checkable
The reviewer SHALL see a submission preview grouped by section, count and action. Each assessment SHALL identify a specific issue, response and reviewed version, survive retries and remain advisory.

#### Scenario: 分段交接
- **WHEN** 新增意见、确认和退回并存，部分意见没有章节
- **THEN** 预览列出新增、确认、退回与未定位项，取消无回执，确认后完整结果与历史可校验，接收方能重算汇总

#### Scenario: 旧判断
- **WHEN** 另一版已发布或答复已替换，旧页试图确认
- **THEN** 拒绝过时判断并保留未发内容，禁止静默挪到新稿或更改正式流程

#### Scenario: 修订说明缺证
- **WHEN** Agent 声称修改但缺少有效对应位置
- **THEN** 明确标记证据不足，允许查看原意见和退回，不展示已核实变更
