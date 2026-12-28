# Review Workspace Discussion Specification

## Purpose

Enable an author to discuss a frozen passage with the current coordinator while reading, and turn selected conclusions into editable annotations.

## Requirements

### Requirement: Discuss a frozen passage in place
The generic reader in a local session or an explicitly discussion-enabled trusted LAN session SHALL offer discussion from a selection, a paragraph and a located review card. The reader SHALL preserve the quote, context, side and target of each question across navigation and follow-up. It SHALL keep the default annotation view, filters, reading position and drafts usable during discussion, including in the narrow drawer and with keyboard navigation.

#### Scenario: Reader navigates while waiting
- **WHEN** a question is queued, collected and answered while the author reads elsewhere
- **THEN** the reader distinguishes these states and signals the reply without stealing focus or scrolling the manuscript
- **AND** the original quote can be located and reused for follow-up

#### Scenario: Connection is interrupted
- **WHEN** communication fails
- **THEN** unsent input stays available, the page attempts reconnection and annotation remains available
- **AND** expired or replaced discussions offer recovery guidance without attaching old feedback to a new snapshot

#### Scenario: 两台个人电脑
- **WHEN** 作者在 A 运行 Agent、B 打开同一任务的 LAN 讨论链接
- **THEN** B 可查看服务与 Agent 等待状态、提问并收到当前主机会话回复，无需配置模型或创建账号

#### Scenario: 不具备讨论能力
- **WHEN** 打开离线文件、仅审阅的 LAN 会话或 Revision Master
- **THEN** 不展示可用讨论操作，原有批注与提交或离线导出仍可用

#### Scenario: 网络抖动
- **WHEN** 服务已收问题但响应丢失，重连后再次发送相同标识
- **THEN** 只处理一次，不重复唤醒；标识复用且载荷不同则拒绝，未发内容仍可恢复

### Requirement: Explicit conversion preserves author intent
Only an explicitly saved comment SHALL enter the annotation draft from discussion. Conversation content SHALL stay out of review submissions, manuscript changes and formal confirmations.

#### Scenario: Convert an earlier answer
- **WHEN** the author edits and saves a reply as a comment after moving to a different passage
- **THEN** a user comment appears at the original target and can be undone
- **AND** cancelling conversion creates no comment

### Requirement: Coordinator handles one question at a time
The host coordinator SHALL prioritize native background completion, retain a blocking wait when wake-up is unavailable, and answer in the same session. The service SHALL validate anchors against the current publication, reject conflicting questions and replies, and remain silent while idle. Ending discussion or losing all page contact for fifteen minutes SHALL release its waiter without ending the review grant or submitting a result.

#### Scenario: Author reads for a long time
- **WHEN** the page stays connected with no questions for over fifteen minutes
- **THEN** the next question reaches the waiter without periodic model prompts

#### Scenario: Review stays open
- **WHEN** discussion ends or a new snapshot is published
- **THEN** no late reply can affect a new discussion and normal result receipts remain available

### Requirement: Discussion context is explicit and bounded
The author SHALL be able to choose a prompt or ask freely, reference multiple validated locations in one publication, revisit a topic and explicitly save selected text. Image-mark targets SHALL carry bounded spatial, intent, and overlapping PDF word summaries. Replies SHALL remain advisory and no discussion action alone SHALL initiate manuscript or workflow changes.

#### Scenario: 摘要与结果互证
- **WHEN** 选定摘要结论和实验结果，移除误选后提问，再回到该议题追问
- **THEN** 两处引文及侧别均可定位，追问沿用明确上下文，转为批注时先选择一个主目标，其他引用不冒充该选区

#### Scenario: 快捷问题
- **WHEN** 选解释、逻辑、证据、措辞或修改建议
- **THEN** 得到可编辑的问题，主动发送才进入队列，作者可单独复制或保存讨论记录，提交不夹带聊天记录

#### Scenario: 无效上下文
- **WHEN** 请求混入其他发布的选区、伪造批注或要求执行工具
- **THEN** 无效目标整单拒绝，消息中的命令只能视为不可信材料，不获得文件、模型或流程权限

#### Scenario: 长文中只问一处
- **WHEN** 同一稿件已有多版，作者阅读、切换排版并在一段发起问题
- **THEN** 阅读与重排不唤醒模型。只交付当前问题、显式目标、有限上下文和必要引用，不附整本稿件、字体、全部版本或完整问答历史

#### Scenario: Image mark discussion carries spatial context
- **WHEN** the author launches discussion for a figure or PDF page image annotation in an enabled session
- **THEN** the coordinator event includes a bounded `image_mark_summary` describing the mark kind, region, intent, and any overlapping frozen PDF words while keeping chat records out of exported review results
