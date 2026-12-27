# 在可信局域网向主机 Agent 提问 · 实施设计

## Context

主机 A 运行当前 Agent，作者在可信私网电脑 B 使用普通浏览器。src/review-workspace/session.ts 的 snapshot 以 local && generic.success 判定能力，reviewDiscussionCommand 拒绝非回环 grant 并访问 grant.port，openSession 把两种路由挂在同一监听器。只改条件会让协调路由暴露在 LAN 且回环请求找不到服务。

## Goals / Non-Goals

可独立落地。仅通用 v2 有问答，Revision Master 与离线使用原交互。单用户、单个待答问题、一个协调等待者，无账户、云服务、模型配置或自主执行。能力不能依赖页面宽度、访问者声称的身份或来源 IP。

## Decisions

用当前发布和明确目标确定上下文，已有稿件引用仅作识别。仅在审阅者提问时交付必要片段和引用，语义判断确需更多材料时主机按权限读取。重连、滚动、切换稿件视图及心跳只走程序。

### 1. 在任务授权时选范围

扩展内部 session-cli.ts 和 session.ts 的创建输入、Grant 与 review_ready，建议 LAN 首启可加 --discussion on|off。主机明确提供仅审阅、审阅并讨论两种选择，说明未加密 HTTP、任何持链且可达者可看后续稿件、提交、提问、读回复及消耗额度。未明确选择增强权限时 LAN 为 off；本机通用维持 on。拒绝无效组合，旧 LAN grant 默认 off。复用授权时禁止通过 resume 或 publish 覆盖范围，变更权限、网络或地址须撤销重建。review_ready.discussion 反映实际可用性。后续历史、草稿同样独立授权，不能因开讨论自动获得。

### 2. 拆开监听器而非复用 LAN 端口

网页沿用绑定单个私网 IPv4 的固定秘密 URL 与当前发布令牌。/discussion 仅在授权时接受同源 JSON POST，严格核对 Host、Origin、内容类型、体积、令牌和正文锚点，保持 /current 与 /result 的边界。LAN 上 /discussion-agent 始终不可达，即使伪造头或带正确密钥也不能分发。浏览器结束当前讨论的既有动作和协调端管理命令分开。

在同一进程内共享 createDiscussion 的内存状态，另绑 127.0.0.1 临时端口，只接协调命令；本机模式可保留同端口回环实现。利用 privateDirectory(id) 保存回环端口、会话身份及每次启动轮换的密钥，限制用户读取，原子发布。reviewDiscussionCommand 核实项目、授权后只向固定回环发请求，禁重定向并拒绝浏览器 Origin。密钥、端口、链接和正文不进通用日志。启动部分失败要关闭已绑定监听器并报告原因，不静默降级。暂停、撤销、失效和异常退出都要终止等待，清除失效端点，重启不改变审阅 URL。

### 3. 保持问答和提交的独立顺序

继续以 --wait-discussion --after CURSOR 等一次，已保存回执优先，其次待答问题；只有处理 review_saved 才前进。用相同问题 ID 重试，相同载荷返回当前状态，不同载荷冲突。等待断开后可重新领取同一 ID，不能执行两次。主机以 UTF-8 stdin 回复，问题和引用只作不可信数据。后台完成唤醒优先，否则阻塞；无心跳模型调用。维持每次发布 200 轮和所有页面断联 15 分钟释放。切换快照先终止旧通道并轮换令牌，拒绝迟到回复，讨论结束仍能等提交。

### 4. 显式上下文与恢复

DiscussionPanel.tsx、discussion.ts 沿用主 anchor，允许最多再附三处同发布定位和可选当前议题父问题 ID。服务端逐项重建引用，限制总量，原有 4,000 字问题、12,000 字批注和请求上限继续有效。切换议题不改变历史目标，已回答内容能主动复制留存。快捷问题只填草稿。区分页面连接、等待者在线、已领取、已回答、重连和结束，不能仅因 HTTP 可达声称 Agent 在线。重连保留输入和待确认 ID，旧发布只提示复制与重开。

## Risks / Trade-offs

- HTTP 链接等同访问能力 → 仅可信 LAN，泄露即撤销，无跨网自动切换。
- 两端启动存在竞态 → 两端都就绪再返回 ready，部分失败清理，测试暂停和端口占用。

## Migration Plan

先交付授权解析和隔离，再联调客户端和指引。联动 AGENTS.md、docs/user/usage-model.md、docs/user/review-workspace.md、docs/developer/manuscript-annotations.md、src/manuscript-guidance.ts 及实际生成来源。回退时先撤销增强授权，保留冻结稿、提交和回执。
