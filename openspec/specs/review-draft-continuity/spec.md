# review-draft-continuity Specification

## Purpose
使同一位作者能从一台个人电脑转到另一台继续审阅未提交的冻结稿件，在网络故障、陈旧标签页和版本切换时保住编辑内容并保持正式提交边界。

## Requirements

### Requirement: Draft transfer is optional and private to a grant
Cross-device draft transfer SHALL require explicit informed opt-in for a connected generic task. Only the current authorized publication SHALL read or update its draft. Local-only persistence SHALL remain usable without it.

#### Scenario: 首次开启
- **WHEN** 作者决定在电脑 B 暂存未提交意见
- **THEN** 先说明 LAN 持链人可读写未交草稿和 HTTP 风险，明确同意后才传输，单独授权讨论不会开启同步

#### Scenario: 隔离
- **WHEN** 离线页面、旧令牌、其他任务、撤销后的设备或 Revision Master 请求草稿
- **THEN** 不泄露内容、不覆盖任何草稿，不降级为公开下载

### Requirement: Resume by content identity
A saved draft SHALL preserve user comments, markup, unfinished editor content, dispositions, pending assessments and reading location for the exact workspace and snapshot. Recovery SHALL validate references and exclude discussion secrets and formal state.

#### Scenario: 换设备
- **WHEN** 在 B 编辑未保存的批注并完成同步，A 使用不同宽度恢复
- **THEN** 恢复同一内容处、目标、文本和可继续编辑的状态，A 的界面偏好不变，不触发提交或等待器

#### Scenario: 换稿
- **WHEN** 有未发送输入时主机发布新稿
- **THEN** 提示先保留旧稿输入，旧内容只在原身份下恢复或另存，不混入新草稿，不因刷新自动丢失

#### Scenario: 断网
- **WHEN** 连续输入期间服务不可达或存储不足
- **THEN** 区分本机保存、未同步和仅内存状态，仍可本地编辑和显式备用导出，重连先核对基线

#### Scenario: 跨端字体不同
- **WHEN** B 正在编辑一条批注，A 没有同样的本机字体，另有同一稿件的独立系列
- **THEN** 只在原工作区和快照恢复文字位置与输入，不传字体、像素滚动值或界面偏好，不跨系列同步，不唤醒模型

### Requirement: Older writers cannot replace newer work silently
The host SHALL condition updates on the acknowledged draft revision. Retries SHALL be idempotent. Conflicting drafts SHALL remain recoverable until the author explicitly chooses a revision.

#### Scenario: 旧标签写回
- **WHEN** A 和 B 从相同版本开始，B 先保存成功，A 随后写入
- **THEN** A 看见冲突及两个版本，可备份、载入或明确覆盖最新基线，再次竞争仍受保护

#### Scenario: 提交确认丢失
- **WHEN** 正式提交已落盘但浏览器未获回执，换设备后重试
- **THEN** 先核实原提交身份，相同提交不重复入历史，冲突不会覆盖最新结果，草稿保存永不增加导出序号
