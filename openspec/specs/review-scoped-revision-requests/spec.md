# review-scoped-revision-requests Specification

## Purpose

让作者在阅读过程中把一处具体改写交给主机上的协调 Agent，同时区分咨询、批注、请求、单次人工授权和新稿发布，防止持有链接的人直接修改文稿。

## Requirements

### Requirement: Two explicit paths from advice
An author SHALL be able to keep a suggestion as an editable comment for later submission or separately request one scoped revision after seeing the proposed before and after text. Ordinary discussion and conversion SHALL remain advisory.

#### Scenario: 先批注后集中处理
- **WHEN** 保存、编辑或取消一条建议批注
- **THEN** 不产生改稿请求，只有显式提交的反馈进入结果，现有集中修订流程保持可用

#### Scenario: 在 B 请求
- **WHEN** 作者核对当前稿单处文字、建议、理由和影响后主动发起
- **THEN** A 收到待确认的独立请求，B 显示等待主机确认，不发送整段聊天，不直接改稿或提交

#### Scenario: 无可写来源
- **WHEN** 仅有扫描页、多个候选位置或主机无法承接
- **THEN** 说明待补材料或需定位，可继续讨论或保存批注，不自行选源

### Requirement: Only the host authorizes one exact edit
A trusted host-side human confirmation SHALL identify the current request, source, scope, proposed change and destination before the coordinating Agent can act once. Every applicable research, revision and workflow precondition SHALL still apply.

#### Scenario: 远端不能代签
- **WHEN** 浏览器消息声称已授权，或提交回执、回复、链接持有者要求直接执行
- **THEN** 不写文件、不生成虚假批准，主机独立确认，拒绝或取消应安全结束

#### Scenario: 范围变化
- **WHEN** 确认前后发生正文漂移、请求替换、扩大改动、撤销或版本切换
- **THEN** 原确认不可用，显示受影响内容，需重新核实当前差异并取得针对新范围的决定

#### Scenario: 契约缺失
- **WHEN** 正式修订缺少真实路线图、必要变更批准或正式控制
- **THEN** 暂停执行并说明依赖，不能从请求合成批准、路线图标识或绕过补丁验证

#### Scenario: 同篇稿件有多个候选源
- **WHEN** 稿件 ID 正确但目标属于旧版本、同稿其他任务或只读 PDF
- **THEN** 主机拒绝直接沿用该位置或授权，重新核实真正的源与范围，浏览器只保留建议

### Requirement: Verification precedes republication
The coordinator SHALL verify the requested edit and unaffected material before reporting success. Publishing a new frozen edition SHALL be a separate explicit choice. Retries SHALL never repeat a completed edit.

#### Scenario: 改好但暂不发布
- **WHEN** 主机核实产物并暂缓发布
- **THEN** 页面区分已核实和已发布，旧快照、未交意见和正式流程保持不变

#### Scenario: 中断重试
- **WHEN** 执行后回复丢失、发布失败或主机恢复
- **THEN** 先核实已存在的产物与请求记录，只重试未完成的步骤，不能证明执行状态时暂停而不重放

#### Scenario: 确认发布
- **WHEN** 作者选择发布已核实稿件
- **THEN** 原链接提示新版本，可先保留当前输入，受影响意见进入待确认，不自动解决
