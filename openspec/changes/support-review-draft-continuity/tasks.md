# 在个人设备间接续未提交审阅 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 草稿投影

- [ ] 1.1 统一 store.ts 序列化与恢复，验证空编辑器、图片标记、处置、核对、侧别和位置，拒绝错稿、未知字段及无效锚点。
- [ ] 1.2 提供默认关闭的单独授权与主机私有存储，验证未授权不上传、停机可恢复、撤销后不可访问、离线与 Revision Master 不启用。
- [ ] 1.3 在开发指南写明保留期和隔离路径，断言暂存不改变项目文件、结果、回执或游标。

## 2. 同步及冲突

- [ ] 2.1 实现基线比较、幂等写和串行落盘，测试 A/B 同读 5、B 成功写 6、A 冲突及再次竞争写 7。
- [ ] 2.2 增加保存状态、断网恢复和冲突界面，验证备份、明确载入或覆盖、旧响应乱序、存储不足和切版前留存。
- [ ] 2.3 绑定未确认提交 UUID 与原载荷，模拟响应丢失后换端重试，验证历史只有一次、导出序号正确，普通提交不受影响。
- [ ] 2.4 更新 AGENTS.md、docs/user/usage-model.md 与阅读指南，在两个独立浏览器配置下复核开关、手动恢复、不同栏宽定位和停用。
- [ ] 2.5 依照统一原型的冲突场景在两台字体不同的电脑恢复同一段，检查同稿其他系列无草稿串入，自动暂存不产生 Agent 事件。

## 3. 联调验收

- [ ] 3.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [ ] 3.2 运行下列相关套件和 `openspec validate support-review-draft-continuity --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-session.test.js .test-dist/tests/review-session-browser.test.js .test-dist/tests/review-workspace-v2.test.js
```
