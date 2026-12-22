# ARS v3.24.4 → v3.24.6 增量记录

2026-12-23（Asia/Shanghai）。以正式标签的解引用提交为准，包含 v3.24.5，排除未发布 main。子模块无本地修改。相对 v3.24.4 的 67 个提交涉及 138 个文件，新增 20、修改 118、删除 0。计数来自 git diff --name-status，不计 Git 树目录。MODE_REGISTRY 只改日期版本，路由仍为五个 Skill、35 个模式。

## 维护命令 diff

```text
upstream.version: v3.24.4 -> v3.24.6
upstream.commit: 23807f987024f2e038d12fd9e4e5d2a7cc228674 -> b6452dd7294ca0c34eded07bc8e5fac723528359
extraction.artifact_count: 131 -> 131
conversion.capability_count: 57 -> 57
review.section_coverage: 0.9438364927587116 -> 0.9452538012478496
review.rule_coverage: 0.9684257958694048 -> 0.9694004547388005
```

## 提取差异

索引按路径匹配，未新增或删除提取件。下表路径相对 authoring/ars。20 份正文变化，2 份只调整来源标注。其余 109 份保持不变。M3 的 review-notes.md 补充撤稿附件及评审标准出处。逐件摘要见 02，17 个变更包的语义判定见 05。

| ID | 文件 | 变化 |
|---|---|---|
| CAP-M1-02 | `m1-research/capabilities/02_source_quality_grading.md` | 正文 |
| CAP-M2-04 | `m2-writing/capabilities/04_drafting.ms-variant.md` | 正文 |
| CAP-M2-04 | `m2-writing/capabilities/04_drafting.rr-variant.md` | 正文 |
| CAP-M2-06 | `m2-writing/capabilities/06_citation_format_compliance.md` | 正文 |
| KP-M2-07 | `m2-writing/knowledge/07_writing_quality_check.md` | 正文 |
| CAP-M3-03 | `m3-integrity-review/capabilities/03_editorial_judgment.reviewer-variant.md` | 正文 |
| CAP-M3-04 | `m3-integrity-review/capabilities/04_specialist_review.r1-variant.md` | 正文 |
| CAP-M3-04 | `m3-integrity-review/capabilities/04_specialist_review.r2-variant.md` | 正文 |
| CAP-M3-04 | `m3-integrity-review/capabilities/04_specialist_review.r3-variant.md` | 正文 |
| CAP-M3-05 | `m3-integrity-review/capabilities/05_devils_advocate.reviewer-variant.md` | 正文 |
| CAP-M3-06 | `m3-integrity-review/capabilities/06_review_synthesis.md` | 来源标注 |
| CAP-M3-07 | `m3-integrity-review/capabilities/07_pre_submission_self_check.md` | 正文 |
| KP-M3-05b | `m3-integrity-review/knowledge/05b_attack_intensity_preservation.reviewer.md` | 来源标注 |
| KP-M3-10 | `m3-integrity-review/knowledge/10_top_journals_by_field.md` | 正文 |
| CAP-M4-03 | `m4-revision-finalize/capabilities/03_format_rendering.md` | 正文 |
| KP-M4-04 | `m4-revision-finalize/knowledge/04_latex_template_reference.md` | 正文 |
| KP-M5-15 | `m5-side-branches/knowledge/15_re_review_mode_protocol.md` | 正文 |
| KP-M5-16 | `m5-side-branches/knowledge/16_semantic_scholar_api_protocol.md` | 正文 |
| KP-M5-17 | `m5-side-branches/knowledge/17_openalex_api_protocol.md` | 正文 |
| KP-M5-18 | `m5-side-branches/knowledge/18_crossref_api_protocol.md` | 正文 |
| KP-M5-19 | `m5-side-branches/knowledge/19_arxiv_api_protocol.md` | 正文 |
| KP-M5-32 | `m5-side-branches/knowledge/32_cross_model_verification.md` | 正文 |

## 转换与验证

- OpenSpec 变更 absorb-ars-v3-24-6 记录了正式复核节点和授权规则。academic-paper 已提供 citation_compliance_report，父图只需声明映射，无需改写子图。旧轮交接时间晚于新轮时，原选择逻辑误取第一轮稿件与回复。按完成轮次选择后，乱序时间戳回归通过。
- 上游 14 个 check_*.py 不是七个离线检查器的直接入口。四个索引客户端和 _text_similarity 的变化由采集协议承接。retraction_status 和 check_manuscript_retractions 的语义由决策后附件承接。工作流锁、ledger、测试工具、宿主配置及模型传输不进入能力执行链。
- skills/arsu 是转换器的静态投影。review_panel_provenance.py 已有投影随上游同步 CRLF 规范化，未执行。实际节点以 skills/capabilities 的声明为准，没有新增脚本入口或网络请求。sr-screener 的共享引用随投影刷新，八种模式的自有提取件和执行实现未改。
- 审阅工件按子图声明解析别名和入口，分别显示写作、再审、排版的相关节点。模式数由实际面板统计。审阅结果见 04 和 05。
- extraction:index 与 extraction:index:check 通过。arsu:anchors:manifest、arsu:anchors:check 校验 58 个锚点和 330 个源文件，arsu:runtime-policy:check 校验 41 个来源。连续两次 author 对全部能力包逐文件比较一致，arsu:check 和转换幂等检查通过。pnpm check、pnpm lint 与打包 CLI 七项检查通过，包括篡改拒绝。
- 临时工作区以已完成的修订和决策记录作输入，逐次省略复核稿和复核报告，提交均返回 node_output_missing。完整提交的 dry-run 结果交给 format 子图后，manuscript_draft 指向 checked_manuscript.md。未进行真实 DOI 披露、跨模型调用或 TeX 编译。

## 测试结果与边界

- `UV_CACHE_DIR=/tmp/researchspec-uv-cache pnpm test` 首轮共 653 项，647 通过、4 跳过、2 失败。跳过项包括缺少 python-docx 的渲染测试及三个受环境限制的测试。
- CLI 流水线夹具漏报 initial_citation_report，写作子图返回 subgraph_output_unplanned。修正夹具后按常规测试输出目录重新编译，运行 arsu-*、preset-graphs、graph-run-advanced、graph-cli-main，59 项全部通过。补跑未重复整个套件。
- 另一失败为 own-vendor-maintenance 对 paper-humanizer 与 revision-master 的 registry_subset_sha256、packages_tree_sha256 校验。独立导出 d3ae9cb1 的检查脚本、上游输入、审计记录、提取索引、能力包和 registry，使用相同依赖运行 `node scripts/own-vendor-maintenance.mjs check`，标准输出和错误合并后与当前工作区逐字节相同。未刷新无关 vendor 的审计基线。
