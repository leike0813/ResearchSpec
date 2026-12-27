# 在可信局域网向主机 Agent 提问 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 授权和网络隔离

- [ ] 1.1 扩展 session-cli、Grant 和 review_ready，在 review-session 参数化覆盖本机、旧 LAN、显式启用、无效组合、恢复提权及 Revision Master。
- [ ] 1.2 隔离 /discussion-agent 监听器与私有凭据，实测 LAN 监听端即使收到协调头也不可访问；回环无密钥及带网页 Origin 同样失败。
- [ ] 1.3 将双监听纳入启动、关闭、恢复、撤销，测试第二端绑定失败清理、端口占用、密钥轮换和旧链接失效。
- [ ] 1.4 更新 AGENTS.md、docs/user/usage-model.md 与开发指南的授权风险及命令示例，核对帮助和实际 ready 输出。

## 2. 讨论和协调

- [ ] 2.1 扩展 discussion.ts 与 discussion-target.ts 的多位置上下文和议题，验证超限、错侧、跨版、重复 ID、伪造引用与冲突拒绝。
- [ ] 2.2 验证同时收到问题与回执时的优先级、重试幂等、换版拒绝迟到回复、断联到期和仍可收取结果。
- [ ] 2.3 更新 src/manuscript-guidance.ts、相关准备提示及转换器源指令，检查打包指令能在同一主机会话等待与答复，且只处理回执才移动游标。
- [ ] 2.4 以统一原型的联合提问场景做双机实测。比较短稿与多轮长稿的等待事件，确认无空闲唤醒，正文之外无整稿、历史或字体载荷。

## 3. 远端阅读

- [ ] 3.1 扩展 DiscussionPanel、客户端状态及快捷提问，浏览器验证无等待者、已领取、掉线、保留输入、按议题追问和复制。
- [ ] 3.2 测试摘要与实验结果联合提问，转为批注时选择目标并保存，确认导出只有该批注。更新 docs/user/review-workspace.md。
- [ ] 3.3 用非敏感冻结稿实测 A 主机与 B 电脑的连接、提问、答复、提交、新稿发布、重新等待与撤销，记录固定 URL 是否复用，不记录密钥。

## 4. 联调验收

- [ ] 4.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [ ] 4.2 运行下列相关套件和 `openspec validate enable-lan-review-discussion --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-session.test.js .test-dist/tests/review-session-browser.test.js .test-dist/tests/review-workspace.test.js
```
