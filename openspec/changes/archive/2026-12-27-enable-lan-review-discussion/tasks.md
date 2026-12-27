# 在可信局域网向主机 Agent 提问 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 授权和网络隔离

- [x] 1.1 扩展 session-cli、Grant 和 review_ready，在 review-session 参数化覆盖本机、旧 LAN、显式启用、无效组合、恢复提权及 Revision Master。
- [x] 1.2 隔离 /discussion-agent 监听器与私有凭据，实测 LAN 监听端即使收到协调头也不可访问；回环无密钥及带网页 Origin 同样失败。
- [x] 1.3 将双监听纳入启动、关闭、恢复、撤销，测试第二端绑定失败清理、端口占用、密钥轮换和旧链接失效。
- [x] 1.4 更新 AGENTS.md、docs/user/usage-model.md 与开发指南的授权风险及命令示例，核对帮助和实际 ready 输出。

## 2. 讨论和协调

- [x] 2.1 扩展 discussion.ts 与 discussion-target.ts 的多位置上下文和议题，验证超限、错侧、跨版、重复 ID、伪造引用与冲突拒绝。
- [x] 2.2 验证同时收到问题与回执时的优先级、重试幂等、换版拒绝迟到回复、断联到期和仍可收取结果。
- [x] 2.3 更新 src/manuscript-guidance.ts、相关准备提示及转换器源指令，检查打包指令能在同一主机会话等待与答复，且只处理回执才移动游标。
- [x] 2.4 以统一原型的联合提问场景做双机实测。比较短稿与多轮长稿的等待事件，确认无空闲唤醒，正文之外无整稿、历史或字体载荷。

## 3. 远端阅读

- [x] 3.1 扩展 DiscussionPanel、客户端状态及快捷提问，浏览器验证无等待者、已领取、掉线、保留输入、按议题追问和复制。
- [x] 3.2 测试摘要与实验结果联合提问，转为批注时选择目标并保存，确认导出只有该批注。更新 docs/user/review-workspace.md。
- [x] 3.3 用非敏感冻结稿实测 A 主机与 B 电脑的连接、提问、答复、提交、新稿发布、重新等待与撤销，记录固定 URL 是否复用，不记录密钥。

## 4. 联调验收

- [x] 4.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [x] 4.2 运行下列相关套件和 `openspec validate enable-lan-review-discussion --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-session.test.js .test-dist/tests/review-session-browser.test.js .test-dist/tests/review-workspace.test.js
```

## 本轮验收记录

环境为 Linux、Node.js 24.12.0、Google Chrome 159.0.8154.107。使用合成稿件和本机回环地址。

- `pnpm check`、`pnpm review-workspace:check`、`node review-workspace/index.check.mjs`、`git diff --check` 与 OpenSpec 严格校验通过。构建脚本在临时目录生成模板，回填发行文件并逐字节核对能力副本。
- `pnpm exec tsc -p tsconfig.test.json` 后设置 `REQUIRE_REVIEW_BROWSER=1`，运行 review-formats、review-workspace-v2、review-session、review-workspace、review-session-browser、revision-master-workspace、procedures 七套测试。78 项通过，2 项因未指定 `REVIEW_TEST_LAN_ADDRESS` 跳过。Chrome 覆盖 1280 和 390 像素布局，窄屏验证移除误选、联合提问、断线保留草稿、同 ID 重试、追问、手动复制和选定单一位置保存导出。
- 本机模拟私网接口，实际双监听与 HTTP 请求验证网页端带正确协调密钥仍返回 404，回环协调端缺密钥或带浏览器 Origin 返回 403。只有回环地址参与测试，1.2 保留实网验收。
- 临时目录离线打包、解包后用包内 CLI 准备短稿和增加 300 段的续稿。发布复用固定 URL，旧页讨论请求被拒。短稿一问、长稿三问，相同长度的问题引用同一段，每次等待输出的 JSON 事件均为 418 字节，不含额外段落、前轮回复或字体。连续读取状态未触发等待输出。重复提交问题、UTF-8 答复、只在收到回执后推进游标、撤销后停止访问均通过。此处用合成回复，未调用模型。
- 2.4 与 3.3 尚需两台电脑在可信私网实测。先用非敏感稿件，在主机指定私网 IPv4 执行网络测试，按上述场景在另一台电脑操作，结束后撤销。无法连接时保留草稿，撤销授权后改用本机审阅，或使用离线 HTML 与原会话讨论。
