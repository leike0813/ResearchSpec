---
name: own-vendor-maintenance
description: Add, update, regenerate, or audit ResearchSpec capability packages derived from a user-owned upstream.
---

# Own Vendor Maintenance

本 Skill 固化 ResearchSpec 对“用户自有上游项目”的统一吸纳与维护路径：

```
分析 -> 吸纳 -> 转换 -> 审阅 -> 审计
```

当前纳入管理的项目：

| vendor | anchor | extraction | capability packages | delivery assets |
|---|---|---|---|---|
| `paper-humanizer` | `snapshot-94bf438` | `authoring/paper-humanizer/extraction-index.json` | 4 个核心 capability 包（无 `cap-` 前缀） | `hooks/paper-humanizer/guard.md`、`hooks/paper-humanizer/inject.cjs`、`hooks/paper-humanizer/LICENSE`（MIT 原许可） |
| `revision-master` | `snapshot-13e69610` | `authoring/revision-master/extraction-index.json` | 5 个核心 capability 包（无 `cap-` 前缀） | — |
| `chinese-patent-helper` | `snapshot-e358703` | `authoring/chinese-patent-helper/extraction-index.json` | `generation-chinese-patent-filing`（独立 Procedure） | 国知局五书模板、CC0 sRGB 配置（见 catalog） |

用户自有 bundle 可以只交付 domain 中的隐藏 standalone Procedure。此类能力仍受
manifest、registry、domain 交付和 parity 检查约束，但不声明 profile 依赖，也不拥有 run、
node、Gate、Decision 或 transition 权威。只有需要 graph 组合时才增加 profile。

目录总览：

```text
audits/own-vendors/
  catalog.json
  <vendor_id>/
    <anchor>/
      01-analysis.md
      02-ingestion.md
      03-conversion.md
      04-review.md
      05-semantic-review.md
      artifacts/parity-packages.json
      manifest.json
```

## Delivery assets（可选）

catalog 条目可声明可选 `delivery_assets` 字符串数组，值为项目相对路径：

- 路径必须安全、不重复且指向普通文件；绝对路径、`..`、symlink、缺失或非普通文件都会让脚本直接报错。
- `records` 在 `03-conversion.md`、`04-review.md` 生成 path/sha256 身份表（sha256 取文件原始字节）；未声明时两份记录不增加段落。
- `baseline` 将 `delivery: { assets: [{ path, sha256 }] }`（按路径排序）固化进 `manifest.json`。
- `check` 整体比较 `manifest.delivery` 与当前状态：声明增加/移除或任一资产字节漂移都 FAIL，即使 capability 包字节未变。
- delivery assets 的冻结与审阅独立于 capability package parity，但不获得 runtime workflow 权威：它们只承载交付给宿主的内容与发布器，不参与 Gate、Decision、节点状态或任何 workflow 变更。语义审阅必须在 `05-semantic-review.md` 记录其 derivation 与 runtime 权威边界。

## 维护模式

| 模式 | 触发 | 动作 |
|---|---|---|
| `anchor-baseline` | 为当前 vendor 版本建立或刷新锚点 | `records` -> Agent 完成 `05-semantic-review.md` -> `baseline` |
| `incremental-update` | 上游 vendor 更新后做增量吸纳 | 新 anchor + 受影响的 extraction/capability 清单 |
| `audit-check` | 复核某锚点与当前工作区一致 | `check` |
| `artifact-regen` | 仅重新生成 vendor capability 与 parity | `artifacts` |
| `add-vendor` | 加入一个新的用户自有上游项目 | 见下方“新增 vendor” |

## 常用命令

```bash
node scripts/own-vendor-maintenance.mjs artifacts [vendor]
node scripts/own-vendor-maintenance.mjs records [vendor] [anchor]
node scripts/own-vendor-maintenance.mjs baseline [vendor] [anchor]
node scripts/own-vendor-maintenance.mjs check [vendor] [anchor]
node scripts/own-vendor-maintenance.mjs diff <vendor> <old-anchor> <new-anchor>
```

不带 `vendor` 时，`records` / `baseline` / `check` / `artifacts` 作用于 catalog 中全部 vendor。

Package scripts：

```bash
pnpm own-vendor-maintenance:artifacts
pnpm own-vendor-maintenance:records
pnpm own-vendor-maintenance:baseline
pnpm own-vendor-maintenance:check
```

## 阶段一：分析

1. 记录上游身份：`SOURCE.json` 的 `name`、`commit`、`source_tree`、`license`。
2. 确定分析范围：完整 `upstream_root` 文件清单、extension 分布、与已有 extraction artifact 的映射。
3. 更新 `audits/own-vendors/catalog.json`：
   - `vendor_id`、`release_label`、`anchor_id`、`source_meta`、`upstream_root`、`extraction_index`、`author_script`、`capability_ids`；可选 `delivery_assets`。
4. 核对 `01-analysis.md` 的机器清单，将影响分析与判断写入 `05-semantic-review.md`。

## 阶段二：吸纳

1. 只改受影响的 extraction artifact；未受影响 artifact 一个字节都不能改。
2. 每个 artifact 保留 verbatim body，并更新来源对照、变更台账与说明。
3. 运行 extraction 回归测试，确认 `extraction-index.json` 全部 pass。
4. 核对 `02-ingestion.md` 的提取清单，在 `05-semantic-review.md` 记录变更及验证结果。

## 阶段三：转换

1. 更新对应 authoring sources：
   - `src/arsu-converter/authoring/<vendor>-sources.ts`
   - `src/arsu-converter/authoring/<vendor>-cli.ts`
   - `src/arsu-converter/authoring/procedures/<vendor>/**.md`
2. 硬性不变量：
   - capability ID kebab-case，`capability_id == source_path == SKILL.md name == 目录名`。
   - capability `SKILL.md` 不得包含 next-node / next-phase / 上游 agent-team orchestration。
   - 脚本与模板资产必须从 extraction artifact 复制，且 `.py` 资产在打包时剥离提取头。
3. 生成与验证：
   - `pnpm <author_script>` 两次，字节级一致。
   - `pnpm capability:parity`。
   - `pnpm check`、`pnpm lint`。
   - 全量测试：`UV_CACHE_DIR=/tmp/researchspec-uv-cache pnpm test`。
4. 核对 `03-conversion.md` 的能力包和交付资产，在 `05-semantic-review.md` 记录实际测试结果。

## 阶段四：审阅

1. 运行 `node scripts/own-vendor-maintenance.mjs artifacts <vendor>`：
   - 执行 vendor author script；
   - 运行全局 parity audit；
   - 将 vendor package 的 parity slice 写入 `audits/own-vendors/<vendor>/<anchor>/artifacts/parity-packages.json`。
2. 机器审计确认：
   - vendor packages 全部 operational；
   - `below_section_threshold`、`below_rule_threshold`、`output_missing`、`knowledge_below_threshold`、`flow_retained` 全部为空。
3. **Agent 语义审阅门（不能省略，不能只贴脚本输出）**：
   - 对每个 capability，阅读上游 extraction 原文与生成的 SKILL/knowledge，判定 `preserved / adapted / removed / gap`，并记录证据路径与原文片段。
   - 执行流程权威检查：grep 生成 SKILL 的 next-node/next-phase/agent-team 模式。有 profile 的能力确认流程锚点由 graph profile 承接；standalone capability 确认不依赖 profile、只作为独立 Procedure 交付，且不拥有 ResearchSpec workflow state。
   - 若 vendor 声明 `delivery_assets`，逐项记录 derivation 与 runtime 权威边界；该判定独立于 capability parity 结论。
   - 将结果写入 `audits/own-vendors/<vendor>/<anchor>/05-semantic-review.md`，必须以 `## 结论` 给出 `declared-fit / declared-fit-with-notes / not-fit`。
   - `05-semantic-review.md` 含 `[NOT-COMPLETED]` 时，`baseline` 必须拒绝生成 manifest。
4. 核对 `04-review.md` 的机器结果；语义结论单独写入 `05-semantic-review.md`。

## 阶段五：审计固化

1. 运行 `node scripts/own-vendor-maintenance.mjs records <vendor> <anchor>`，从全局报告提取本 vendor 的条目和共享阈值，刷新 `parity-packages.json` 与 `01–04`；已存在的 `05-semantic-review.md` 不会被覆盖。
2. 运行 `node scripts/own-vendor-maintenance.mjs baseline <vendor> <anchor>`，先校验语义结论，再生成 `manifest.json`，沿用本锚点的创建时间，固化上游树、extraction index、registry subset、packages tree、delivery assets（若声明）、parity slice、维护 Skill、catalog 共享元数据和当前条目、五份记录 SHA-256。
3. 运行 `node scripts/own-vendor-maintenance.mjs check <vendor> <anchor>`，必须 `OK`。
4. 若为增量更新，运行 `diff <vendor> <old-anchor> <new-anchor>` 并归档到新锚点记录。
5. 提交时保持审计目录与生成物同步；审计记录必须可独立验证，不依赖聊天历史。

## 新增 vendor

未来加入新的用户自有项目时：

1. 在 `vendor/<new-vendor>` 放置 `SOURCE.json` 与 `upstream/` 快照。
2. 建立 `authoring/<new-vendor>/` 与规范的 `authoring/<new-vendor>/extraction-index.json`，逐字节验证。
3. 增加 `src/arsu-converter/authoring/<new-vendor>-sources.ts`、CLI 与 procedures；生成 capability packages，仅在需要 graph 组合时生成 graph profile。
4. 在 `package.json` 增加 `<new-vendor>:author`。
5. 在 `audits/own-vendors/catalog.json` 追加 vendor 条目。
6. 建立首锚点，完成 Agent 语义审阅，运行 `records -> baseline -> check`。
7. 本 Skill 无需改代码即可管理新 vendor。

## 增量维护规则

- 子模块/快照必须可描述（tag/commit），脏输入禁止生成锚点。
- 先 `diff` 后改文件；未变化的 extraction artifact 不得重写。
- capability 重命名或删除属于破坏性变更，必须同步 tests、docs、审阅工件、OpenSpec change 和引用该 capability 的 graph profiles。
- 上游脚本/示例文件只做审计或参考；打包后也不由 ResearchSpec 执行。
- 单个 catalog 条目或 parity 包变化时，只刷新所属 vendor 的锚点。catalog 共享元数据、共享阈值或本 Skill 变化时，核对各 vendor 生产身份后刷新受影响锚点。
- own-vendor 包同时属于 ARSU 聚合锚点；更新后按 `arsu-maintenance` 刷新当前聚合审阅工件、语义复核、records、baseline 和 check。保留 ARS 上游、提取件、能力包和 graph 的未变字节。
