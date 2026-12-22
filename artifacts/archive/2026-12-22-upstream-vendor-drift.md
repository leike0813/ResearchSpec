# 上游漂移快照（2026-12-22）

一次性只读调查记录。不是长期维护权威，不作为吸纳决策的替代；正式吸纳按各 vendor 的 maintenance Skill 执行。

## 方法

- 钉住版本取自 `.gitmodules` 的 `git submodule status` 与 `vendor/*/SOURCE.json`，交叉核对 `git ls-tree HEAD vendor/`。
- 上游最新 ref 用 `git ls-remote --heads --tags <url>`（不 fetch、不写 submodule 对象库）。
- 增量规模用 GitHub compare API（`repos/<repo>/compare/<pin>...<head>`）与 recursive tree API（`repos/<repo>/git/trees/<sha>?recursive=1`），路径级增/删/改在本地比对。
- 仓库工作区当时无未提交改动；未运行转换器、`check` 或任何会写盘的 maintenance 命令。

## 汇总

| 上游 | 钉住 | 上游最新 | 增量 | 吸纳影响 | 结论 |
|---|---|---|---|---|---|
| ARS（Imbad0202/academic-research-skills） | v3.24.4 `23807f987024f2e038d12fd9e4e5d2a7cc228674` | v3.24.6 `b6452dd7294ca0c34eded07bc8e5fac723528359`；main `8fe2f06ed7059b66aa07f40e0ecbfdfb4189dfbb` | v3.24.4→v3.24.6：67 commits，+22 / ~151 路径；v3.24.6→main：63 commits，161 文件（未发布） | 3 个 SKILL.md、各 agents/references、shared passport schema、14 个 `scripts/check_*.py` | 需吸纳 |
| ToolUniverse | v1.5.10 `6b50abef032a702554e2b34a4f592ee674f12f8f` | v1.6.4 `77a31d4d411967aad7cb8155c6dbadbd20db1ba6` | 361 commits；raw `skills/` 1165→1179 路径，+14 / ~91；全树 +723 / -4 / ~1319 | 已审 130 个中 29 个 SKILL.md 变、6 个资源集变；5 个新 Skill 目录未审 | 需吸纳 |
| patent-disclosure-skill（handsomestWei） | `91e3b43a3e6b568c627bc83ffcb73ff453bf0304`（main-13） | main `c314bf1caa87b67bd4af0bb35b8023b340c0b18e` | 28 commits，242 文件；`skills/` 634→757 路径，+149 / -26 / ~136 | 9 个 SKILL.md；新增 `patent-distill`、`patent-layout`；`patent-disclosure/prompts/fence/*` 与 4 个 schema 移除 | 需吸纳 |
| chinese-patent-helper（leike0813） | `14d40f003e9ca7d1d55dabbbd7d1aea455367368`（`snapshot-14d40f0`） | main `e35870336b319fe3f89e06a8f091c3d7ea2778e0` | 1 commit，21 文件；`chinese-patent-helper/` 子树 ~12 / +1 | SKILL.md、6 个 scripts、新增 `scripts/filing_table_image.py` | 需吸纳 |
| education-agent-skills（GarethManning） | v3.1.0 `c0c82fb682001177b855576e45f27cc5e786e4c4` | v3.2.0 `b7b038a6cbc0a9d7eda5bfb56a08825176c5b1ef`；main `17b648edd3aeab085f3cae80c5c0d769b71cf7c1` | v3.1.0→v3.2.0：2 commits，+1345 / -3 / ~30；v3.2.0→main：3 commits，43 文件 | `skills/` 390 路径 blob 全同；新增 `plugins/` 1194 文件；main 改 9 个 canonical SKILL.md | 待决策 |
| FinRobot（AI4Finance-Foundation） | `2717499b8e30f242640af08c4ad9afd1113c2d45` | master `b22459c0a7dcabb3113097f82fa9461534d428f3` | 19 commits，37 文件 | admitted 139 源中仅 `README.md` 变；`finrobot_desktop`、`finrobot_autogen`、`finrobot_equity` 改动全在排除面 | 无需吸纳 |
| scientific-agent-skills（K-Dense-AI） | v2.72.0 `526ebce143bc326f44471554e33d66a19c840360` | main `e4e38c16181e688f379e7fbe287a9fae882b447d`（无新 tag） | 13 commits，3 文件 | 仅 `docs/security-report.json`、`docs/security-report.md`、README 版本行 | 无需吸纳 |
| Materials-Science-Skills-For-LLM | `fafd3ab011e4c363658a39c4bb62fc739839d58c` | main 同 | identical | — | 无更新 |
| HistAgent | `47bbe21dc81618489f5d5929358032883a3fe448` | main 同 | identical | — | 无更新 |
| zotero-library-agent-bundle | `ab2b3a7132e6192275aeb3816ab8d66738f53886` | main 同；最新 tag `host-bridge/hbrs-4941ab678f4af83ec61ecda8` 同 | identical | — | 无更新 |
| software-copyright-materials-skill | `6c9e6e72d8afce7aaccc9831ccd645a6ae2ccb16` | main 同 | identical | — | 无更新 |
| paper-humanizer | `84eb2edf9570aea85a799e4c4db559882c19928c` | main 同（本地工作副本同） | identical | — | 无更新 |
| revision-master（leike0813/agent-skills） | `13e69610f216f816f106d1a2a1672eedfa01ac9a` | main `10f3f61374206b32f5726f3a43d3bf0bf45ff2a0` | 仓库 112 commits；`skills/revision-master/` 57 文件 blob 全同 | 仓库新增 16 个其他 Skill，与 revision-master 无关 | 无需吸纳 |

## 需要行动的四个

### ARS → v3.24.6

已审 SKILL 层变化：

- `academic-paper/SKILL.md`，agents：`citation_compliance_agent.md`、`draft_writer_agent.md`、`formatter_agent.md`、`peer_reviewer_agent.md`；references：`committee_correspondence_protocol.md`、`latex_template_reference.md`、`mode_selection_guide.md`、`workflow_phase_details.md`、`writing_quality_check.md`。
- `academic-paper-reviewer/SKILL.md`，agents：`devils_advocate_reviewer_agent.md`、`domain_reviewer_agent.md`、`eic_agent.md`、`methodology_reviewer_agent.md`、`perspective_reviewer_agent.md`；references：`re_review_mode_protocol.md`、`reviewer_sprint_prompt_source.md`、`top_journals_by_field.md`。
- `academic-pipeline/SKILL.md`，references：`process_summary_protocol.md`、`reproducibility_audit.md`。
- `deep-research`：SKILL.md 未变，3 个 agents + 4 个 API protocol references（arXiv、Crossref、OpenAlex、Semantic Scholar）全变。
- `shared/contracts/passport/literature_corpus_entry.schema.json` 与 `shared/cross_model_verification.md` 变更，直接影响契约映射与跨模型审校文本。
- `scripts/`：14 个 `check_*.py` 变更，新增 `check_manuscript_retractions.py`、`_in_place_mutation_lock.py`、`_located_tokens.py`；七个确定性检查器包可能需同步重算逻辑。

未发布增量（v3.24.6→main，63 commits/161 文件）含 `fix(sr-screener): read the year column of a Covidence CSV export`、多组 citation/DOI 校验修复。走 `arsu-maintenance`；锚点 `audits/arsu/v3.24.4-23807f9` 建议直接增量到 v3.24.6（覆盖 v3.24.5）。

### ToolUniverse → v1.6.4

- 29/130 已审 Skill 的 `skills/<id>/SKILL.md` 变更。
- 6 个已审 Skill 的非 SKILL 资源变更：`tooluniverse-cell-line-profiling`、`tooluniverse-crispr-screen-analysis`、`tooluniverse-phylogenetics`、`tooluniverse-precision-oncology`、`tooluniverse-rnaseq-deseq2`、`tooluniverse-target-research`。
- 新增 5 个 raw Skill 目录，均不在已审 130 内：`tooluniverse-cost-effectiveness`、`tooluniverse-protein-design-campaign`、`tooluniverse-reaction-engineering`、`tooluniverse-structure-figure`、`setup-carbonx-remote-tool`。属准入候选（229→234 面）。
- `plugin/skills/`、`plugins/`、`src/` 的改动是宿主打包与实现层，不进入 ResearchSpec 的 raw Skill 转换面；`src/` 变更 698 路径，仍需检查是否有已审 Skill 依赖的 schema/契约文本。

走 `tooluniverse-maintenance`；`artifacts` 会重生成 130 个包，`records/baseline/check/diff` 对齐到 v1.6.x 锚点。

### patent-disclosure-skill → main

- 新增能力面 `skills/patent-distill`、`skills/patent-layout`（均含 SKILL.md）。
- `skills/patent-application` 增补：`tools/distill_ref.py`、`tools/divisional_md.py`、`tools/emit_divisional_html.py`、`tools/html/*`、`prompts/distill_ref.md`、分案 fixtures 与测试；`prompts/*`、`references/schemas/application_plan.schema.yaml`、`tests/test_audit_claims.py` 均改。
- `skills/patent-disclosure` 删除 `prompts/fence/*`（9 文件）与 `references/schemas/{decompose,design_around,family_plan,matrix}.schema.yaml`。
- SKILL.md 改动：根 `SKILL.md`、`patent-application`、`patent-chart`、`patent-disclosure`、`patent-exam-policy`、`patent-oa`、`patent-reader`，以及两个新增。

走 `patent-disclosure-skill-maintenance`；移除路径需在 `audits/patent-disclosure-skill/catalog.json` 登记为 retired，18 能力扩展面需重新准入 `patent-distill`、`patent-layout`。

### chinese-patent-helper → main

- `chinese-patent-helper/SKILL.md`、`references/官方XML转换与草稿导入.md`。
- scripts：`build_filing.py`、`docx_to_cnipa_zip.py`、`filing_docx_reader.py`、`filing_docx_writer.py`、`filing_ir.py`、`filing_markdown.py`、`filing_xml_writer.py` 改；新增 `filing_table_image.py`。
- 提交标题：`Preserve editable filing math and render selected CNIPA tables at print size`，对应新增的表格打印尺寸渲染。

走 `own-vendor-maintenance`，`vendor/chinese-patent-helper/SOURCE.json` 更新到 `snapshot-e358703`（含 source-inventory 重新生成）。

## education 的决策点

v3.2.0 与 v3.1.0 的 `skills/` 390 路径 blob 全同，136 个生产包字节可原样保留。但 v3.2.0 新增 `plugins/`（1194 文件，含 338 个 SKILL.md 副本）、`plugin-src/`、`evals/`、`plugin-catalog.json`，现有不可变审计（330 文件/165 Skill）不覆盖新结构。

v3.2.0→main 的 3 commits 改了 9 个 canonical `skills/` 文件（措辞级，+2~14 行）以及对应 plugin 副本，属未发布漂移。

结论：锚点升到 v3.2.0 必须重审计新结构而生产内容零变化；建议保持 v3.1.0 钉住，只监控 main 的 canonical 措辞漂移，等决定是否采纳 plugin 分发形态再重审。

## FinRobot / scientific 无需动作的依据

- FinRobot：`capability-audit.json` 的 admitted 139 源与 19 commits 的改动集交集仅 `README.md`；被排除的 `finrobot_desktop/desktop/src/i18n/*`、`finrobot_autogen/finrobot/data_source/fmp_utils.py`、`finrobot_equity/*` 不进入生成树。
- scientific：无新 tag；main 只追加安全扫描报告（`docs/security-report.json` +19567 行、`docs/security-report.md` +1274 行）与 README 版本行。

## 额外风险

ARSU 工作副本 `/home/joshua/Workspace/Code/Skill/academic-research-skills-universal` 无 remote、只有 1 个 squash 提交；其 `vendor/ars` 停在 `becfcc40`（ARS `feat(citation-verification) … (#495) (#496)`），比 ResearchSpec 的 v3.24.4 钉住落后 326 commits，比 v3.24.6 更远。`dist/`、`preconverted/` 基于旧字节，不能当作 ARS 增量的对照基线。

ToolUniverse 的 5 个新目录中 `setup-carbonx-remote-tool` 涉及远程服务配置；准入阶段需按既有策略确认是否排除，本次只核到目录名与 SKILL.md 存在性。
