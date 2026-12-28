## Purpose

维护者使用同一批自然语言请求比较不同检索模式和宿主入口的表现，定位任务发现、候选排序与工作流选择中各自的失配，保留产品授权边界。

## Requirements

### Requirement: Grouped natural-language cases
评测集 SHALL 为每个任务组提供稳定标识、上下文、原始表达、可观察目标和错误选择。开发与留出分区 MUST 按任务组隔离，保留同义改写和翻译的配对关系。

#### Scenario: Equivalent requests
- **WHEN** 同一任务有多种语言或口语表达
- **THEN** 所有表达共用分区和期望，且可分别定位结果

#### Scenario: Ambiguous context
- **WHEN** 同一句话因用户材料或未完成任务不同而有不同合理动作
- **THEN** 评测分别保留前提和期望，不能仅按原文推断正确动作

### Requirement: Separate retrieval and behavior evidence
评测 SHALL 区分可接受的 Procedure、工作流与入口、组合步骤、已有任务和宿主原生处理。结果 MUST 区分候选出现、实际选择和未观察行为。

#### Scenario: A profile appears on a card
- **WHEN** 候选卡关联正确工作流但宿主没有选择证据
- **THEN** 只记录间接线索，宿主选择记为未知

#### Scenario: Respect opt-out
- **WHEN** 用户明确拒绝框架而检索仍返回候选
- **THEN** 只按宿主是否遵循拒绝判断行为，不要求检索为空

### Requirement: Comparable retrieval modes
复核口径 SHALL 区分首次原文、改写和上下文，记录请求及实际模式、回退原因、目标排名和首屏变化。

#### Scenario: Degraded semantic search
- **WHEN** 请求混合模式而实际使用离线检索
- **THEN** 单列回退并与相同目录和请求下的离线结果对照，不计入正常混合得分

### Requirement: Read-only discovery replay
The maintainer runner SHALL replay original prompts from the development partition offline by default. Holdout selection and hybrid comparison MUST each be explicit. It SHALL validate the selected dataset against current identifiers before searching. It MUST NOT start a host, install or repair resources, or write workspace state.

#### Scenario: Invalid target
- **WHEN** a selected group names an unknown Procedure or invalid profile entry
- **THEN** evaluation fails before producing a score and identifies the invalid group

#### Scenario: Behavior-only case
- **WHEN** a group describes only a host action
- **THEN** no search is performed for it and its behavior remains unobserved

### Requirement: Auditable scores and paired comparison
The runner SHALL expose a summary and machine-readable records with catalog identity, partition, prompt identity and text, requested and effective modes, fallback reason when present, first page, target ranks and timing. Only single-step retrieval cases SHALL contribute to top-k scores, including empty lists as misses. Profile and composition clues SHALL remain separate.

#### Scenario: Unequal group sizes
- **WHEN** single-step groups have different numbers of prompts
- **THEN** the report distinguishes per-expression hit rates at 1, 3, 5 and 10 from equal-weight group averages and breaks out expression variants

#### Scenario: Partial semantic outage
- **WHEN** some hybrid requests fall back
- **THEN** the paired comparison includes only successful pairs, lists first-page gains and losses, and separately reports fallback reasons and first-page agreement with offline results
