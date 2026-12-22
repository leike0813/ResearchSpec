# ARSU Maintenance Audits

本目录保存上游 ARS 项目维护路径的锚点审计记录。每个锚点目录对应一次可验证的
`分析 -> 吸纳 -> 转换 -> 审阅 -> 审计` 闭环。

当前维护目标：`v3.24.6-b6452dd`（上游提交 `b6452dd7294ca0c34eded07bc8e5fac723528359`）。覆盖 5 个 Skill 的 35 个 mode，含修订后引文复核与排版交接。

## 工件生成

```bash
pnpm arsu-maintenance:artifacts
node scripts/arsu-maintenance.mjs records <anchor>
node scripts/arsu-maintenance.mjs baseline <anchor>
node scripts/arsu-maintenance.mjs check <anchor>
```

`pnpm arsu-maintenance:artifacts` 仅按需重新生成审阅工件：

- `artifacts/generated/capability-parity-report.json`
- `audits/arsu/<anchor>/artifacts/arsu-mode-capability-review.html`
- `audits/arsu/<anchor>/artifacts/arsu-mode-graph-match-assessment.html`
- `audits/arsu/<anchor>/artifacts/arsu-mode-gap-semantic-review.html`

## 增量维护

```bash
node scripts/arsu-maintenance.mjs diff <old-anchor> <new-anchor>
```

详细流程见 `.agents/skills/arsu-maintenance/SKILL.md`。
