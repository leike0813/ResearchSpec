# ARSU Anchor Audit Record Template

## Directory

```text
audits/arsu/<version>-<short_commit>/
  manifest.json
  01-analysis.md
  02-ingestion.md
  03-conversion.md
  04-review.md
  05-semantic-review.md
```

## manifest.json

以当前锚点的 `manifest.json` 为字段示例。核对 `upstream` 的版本和提交、
`extraction` 的索引与统计、`conversion` 的能力注册表和包树、`review` 的
覆盖率及 HTML 哈希，以及 `maintenance` 的维护 Skill 与五份记录哈希。
`created_at` 记录首次固化的时间。

## 工件生成入口

```bash
pnpm arsu-maintenance:artifacts
node scripts/arsu-maintenance.mjs records <anchor>
node scripts/arsu-maintenance.mjs baseline <anchor>
```

## 记录分工

`records` 从本次输入生成四份清单。核对清单后将判断和验证证据写入第五份记录。

| 文件 | 核对内容 |
|---|---|
| 01-analysis.md | 上游版本、库存、模式和影响映射 |
| 02-ingestion.md | 提取索引、逐项哈希与验证统计 |
| 03-conversion.md | 能力包、注册表、包树和图节点 |
| 04-review.md | 模式评估、维护范围内的覆盖率及三份 HTML 工件的哈希 |

`parity_subset_sha256` 绑定报告版本、共享阈值、维护范围内的包和对应汇总。

### 05-semantic-review.md（Agent 必填）

```markdown
# ARSU Anchor Semantic Review — <anchor>

## 审阅范围

列出新旧锚点、涉及的能力和新增、修改、移除的提取件。

## 验证结果

列出执行过的命令、结果、重复生成对比及未验证项。

## 逐项语义判定

| 上游语义 | 转换后承载 | 判定 | 证据 |
|---|---|---|---|

## 流程权威检查

- [ ] ...

## 风险与遗留

## 结论

<declared-fit / declared-fit-with-notes / not-fit> 及理由。
```
