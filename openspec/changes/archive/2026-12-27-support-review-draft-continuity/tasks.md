# 在个人设备间接续未提交审阅 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 草稿投影

- [x] 1.1 统一 store.ts 序列化与恢复，验证空编辑器、图片标记、处置、核对、侧别和位置，拒绝错稿、未知字段及无效锚点。
- [x] 1.2 提供默认关闭的单独授权与主机私有存储，验证未授权不上传、停机可恢复、撤销后不可访问、离线与 Revision Master 不启用。
- [x] 1.3 在开发指南写明保留期和隔离路径，断言暂存不改变项目文件、结果、回执或游标。

## 2. 同步及冲突

- [x] 2.1 实现基线比较、幂等写和串行落盘，测试 A/B 同读 5、B 成功写 6、A 冲突及再次竞争写 7。
- [x] 2.2 增加保存状态、断网恢复和冲突界面，验证备份、明确载入或覆盖、旧响应乱序、存储不足和切版前留存。
- [x] 2.3 绑定未确认提交 UUID 与原载荷，模拟响应丢失后换端重试，验证历史只有一次、导出序号正确，普通提交不受影响。
- [x] 2.4 更新 AGENTS.md、docs/user/usage-model.md 与阅读指南，在两个独立浏览器配置下复核开关、手动恢复、不同栏宽定位和停用。
- [x] 2.5 依照统一原型的冲突场景在两台字体不同的电脑恢复同一段，检查同稿其他系列无草稿串入，自动暂存不产生 Agent 事件。

## 3. 联调验收

- [x] 3.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [x] 3.2 运行下列相关套件和 `openspec validate support-review-draft-continuity --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-session.test.js .test-dist/tests/review-session-browser.test.js .test-dist/tests/review-workspace-v2.test.js
```

## 验收记录

- Linux x86_64、Node.js v24.12.0、Chrome 159.0.8154.107。同一主机的两个独立 Chrome 配置使用 1360 px 与 980 px 窗口，第二端另设等宽字体。验证同段恢复、未完成批注、两端竞争、备份、手动载入、二次确认覆盖、迟到响应、断网、浏览器存储失败及提交回执丢失后换端核对。主机测试另覆盖图片、双语侧别、处置、未完成轮次核对、换稿隔离、恢复及撤销清理。
- 官方构建脚本在临时目录生成模板，补丁同步通用模板、4 份副本及清单。通过 `pnpm check`、变更文件 ESLint、`pnpm review-workspace:check`、`node review-workspace/index.check.mjs`、`git diff --check` 和 OpenSpec 严格校验。离线 npm 打包后验证私有暂存、读取与游标不变。
- 测试命令设置 `REQUIRE_REVIEW_BROWSER=1`，另包含 review-comparison、review-rounds、review-formats、review-workspace、revision-master-workspace 和 procedures。共 93 项，91 通过，0 失败。未设置 `REVIEW_TEST_LAN_ADDRESS`，跳过通用页和 Revision Master 两项私网重启。
- 2.5 仍需两台真实电脑。在可信局域网用合成稿，经明确同意后开启同步。B 编辑并停在中段，A 在不同字体环境载入，检查段落和未提交文字。两端从同一基线分别编辑，确认后写一端停在冲突界面，备份后再选取。另开同稿不同系列应无旧草稿，检查正式回执、游标及讨论等待器均未变化。完成后备份并撤销测试授权。缺少双机环境时保持默认本地模式。
