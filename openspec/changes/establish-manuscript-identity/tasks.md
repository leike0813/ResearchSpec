# 稿件身份 · 施工清单

先读本目录的 proposal、design 和 specs/manuscript-identity。可独立实施，后续多轮审阅只消费本变更提供的引用。

## 1. 身份和兼容性

- [ ] 1.1 在 src/review-workspace/v2.ts 与浏览器 core/types.ts、v2-contract.ts 对齐可选引用，复用现有稳定 ID 规则。用 review-workspace-v2 测试旧稿无字段、显式规格、独立 ID 和非法来源。
- [ ] 1.2 检查结果导出和 session 接收，验证改写或删除身份的提交被拒，同文不同稿的快照摘要即使相同也不能互相提交。确保原版 v2 结果往返不变。
- [ ] 1.3 在 docs/developer/manuscript-annotations.md 写明字段、项目作用域、证据来源和错误分类，核对示例与真实类型一致。

## 2. 准备和接续

- [ ] 2.1 在 prepare-cli.ts 与 prepare.ts 的共用准备路径处理首次分配、明确规格和已验证前驱。用不同测试项目包含相同模板 ID，确认无跨项目自动匹配，inspect 不分配。
- [ ] 2.2 贯通 adapters.ts 及直接组装调用方，测试普通、双语和候选稿保留准确的来源和侧别。核对 review_prepared、workspace.json、提交中引用一致。
- [ ] 2.3 以 Markdown 改名、转 LaTeX、导出 PDF、同稿另开审阅、复制为新研究为表测，核实身份继承或分离。拒绝越界、损坏、冲突或不明确的前驱，检查失败未改写原件及旧稿。
- [ ] 2.4 补齐工具帮助及 docs/user/review-workspace.md 的接续示例，验证仅凭已有工作记录和明确工作区路径可在次日继续，旧稿可选择从新冻结件开始追踪。

## 3. 交接和验收

- [ ] 3.1 同步 AGENTS.md、docs/user/usage-model.md 及协调者对应源指引，核实只有真实歧义才询问，无模型扫描或新公共命令。既有规格与独立 Revision Master 任务不变。
- [ ] 3.2 在共用原型的重名材料场景和正式阅读器中核对可读标题、必要时可查的 ID 和历史隔离。浏览器测试验证不同工作区不会恢复对方草稿。
- [ ] 3.3 更新受影响的发行模板，运行下列检查，确认打包入口与准备输出可往返。记录实际环境和浏览器跳过项。

```sh
pnpm review-workspace:build
pnpm check
pnpm review-workspace:check
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-workspace-v2.test.js .test-dist/tests/review-workspace.test.js .test-dist/tests/review-session.test.js .test-dist/tests/review-session-browser.test.js
openspec validate establish-manuscript-identity --strict
```
