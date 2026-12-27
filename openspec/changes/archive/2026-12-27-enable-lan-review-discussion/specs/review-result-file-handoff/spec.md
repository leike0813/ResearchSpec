## MODIFIED Requirements

### Requirement: Local sessions are bounded and recoverable
Sessions SHALL reject invalid hosts, origins, tokens, paths and oversized submissions. Only prepared review, result and version endpoints are public to the grant by default, plus publication-bound local generic discussion. Extra generic resources SHALL require explicit capability grants and current publication credentials. Coordination SHALL stay host-only. Restarts SHALL preserve origin and browser drafts or report port conflicts.

#### Scenario: Unrelated page attempts a write
- **WHEN** a request lacks the session's exact origin and token or attempts to choose another output path
- **THEN** it is rejected and no project file changes

#### Scenario: Session restarts
- **WHEN** the Agent restarts the same retained snapshot
- **THEN** its original origin is reused, or a port conflict is reported without discarding drafts

#### Scenario: Browser tries to answer as coordinator
- **WHEN** a browser uses its review token to read a pending question as coordinator or supply an answer
- **THEN** the session rejects the request without changing the discussion

#### Scenario: 局域网隔离
- **WHEN** 另一台电脑持有有效讨论链接及本轮网页令牌
- **THEN** 可按授权提问和接收答复，无法访问协调端等待、领取、回复或结束操作，页面与日志均不含协调凭据

#### Scenario: 发布切换
- **WHEN** 发布新稿后旧标签发送问题或读取答案
- **THEN** 旧令牌失效，新页面不取得旧问答，已写入的提交历史仍可用

### Requirement: Explicit network scope per task
The coordinator SHALL ask once for local or trusted LAN scope and warn of HTTP exposure including later drafts. Generic LAN discussion SHALL require opt-in after explaining link access to questions, replies and model cost. Grants SHALL retain scope, port and LAN secret across pauses, restarts and publications. Revoke on completion or scope/address change before regranting. Submissions SHALL require exact origin and a separate publication token.

#### Scenario: Prior approval
- **WHEN** a grant is resumed
- **THEN** the service uses its selected address and URL without prompting again, or reports a binding failure

#### Scenario: LAN link is unknown
- **WHEN** a client requests the server root or a stale LAN URL
- **THEN** it receives neither manuscript nor submission credentials

#### Scenario: 缺省与升级
- **WHEN** 未选择讨论、沿用旧 LAN 授权或尝试用恢复参数提权
- **THEN** 维持仅审阅，禁止悄悄扩大授权，变更范围需撤销再明确选择

#### Scenario: 撤销
- **WHEN** 讨论进行时撤销任务链接
- **THEN** 等待结束，旧页面不能提问、读取答复或提交，凭旧授权不能重启
