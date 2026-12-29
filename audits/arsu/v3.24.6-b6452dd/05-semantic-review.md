# ARS v3.24.6 语义审阅

以 vendor/ars 的 b6452dd 为上游，以下源路径相对该目录，能力名指向 skills/capabilities/<能力名>/SKILL.md 及其 knowledge。对照本锚点两份 HTML 的 35 个模式面板、上游差异、实际生成包和 03 的节点表。22 份提取记录变化，涉及 17 个交付包。检查结果按实际材料和权限判断，词面命中只用于定位。

## 来源与承载

| 上游证据 | 转换结果与判定 |
|---|---|
| deep-research/references/{semantic_scholar,openalex,crossref,arxiv}_api_protocol.md 的 “exact_normalized_title” | discovery-literature-search-screening，preserved。检索时按四份同源协议匹配，年份只打破平局，服务降级单列。 |
| deep-research/agents/source_verification_agent.md 的 “only on an explicit premise-check request” | discovery-source-quality-grading，preserved。仅对点名的主张拆 1–4 个可证伪前提，区分 HOLDS、UNSUPPORTED 和 CONTRADICTED。S2 还要核对首位作者姓氏。无法查证不足以证明伪造。 |
| deep-research/agents/report_compiler_agent.md 的 “all and only the members” | generation-report-compilation，preserved。给出总体、分子与口径，证据不足保留 MATERIAL GAP。 |
| academic-paper/agents/draft_writer_agent.md 的 “Share support” | generation-manuscript-drafting，preserved。比例必须有来源或能从同一总体计算，跨单位的率保留单位，记录修订中的引文变更。 |
| academic-paper/references/writing_quality_check.md 的 “Could this paragraph appear unchanged” | generation-abstract-writing 与 generation-manuscript-drafting、generation-report-compilation，preserved。共用 KP-M2-07 检查相邻陈述的关系和段落用途，保留必要内容。 |
| academic-paper/SKILL.md 的 “Count the changes of every round” 及 agents/citation_compliance_agent.md 的 “Corrected Draft” | check-citation-format-compliance，adapted。首次交付报告，复核时另交含参考文献的独立稿。任一轮改动或记录不全须重新核实，证据完整才允许沿用。按样式核算孤立引文，非 APA 路径仅报告。 |
| academic-paper/agents/peer_reviewer_agent.md 的 “draft under review” 与 academic-paper-reviewer/references/re_review_mode_protocol.md 的 “add no criterion” | check-pre-submission-self-check，adapted。只评价所给版本，重新检查变化，复审附件不能引入标准或裁决。 |
| academic-paper-reviewer/references/top_journals_by_field.md 的 “Clinical Pharmacology & Epidemiology” | design-review-panel-config，preserved。更新 top-journals.md，期刊信息用于选席参考，不构成用户指定的审稿标准。 |
| academic-paper-reviewer/agents/eic_agent.md 的 “Criteria disclosure for synthesis” | judgment-editorial-judgment，preserved。正文前复述所绑定的标准与冲突，未绑定时披露不可用，不从稿件反推标准。 |
| 同目录 methodology_reviewer_agent.md 的 “choose exactly one type” 以及 domain、perspective 的 “Review Body” | judgment-specialist-review，preserved。各席保留盲审声明，算术证据区分六种定位，正文引文至多 25 词，表格明确行列。 |
| 同目录 devils_advocate_reviewer_agent.md 的 “plain manuscript location” | judgment-devils-advocate-stress-test，adapted。区分普通标准判断与带类型的问题清单，专项协议按席位约束，反驳不能靠施压降低严重性。 |
| academic-paper-reviewer/SKILL.md L252–259 的 “opt-in, advisory” | judgment-review-synthesis，adapted。协调者仅据用户清单本地预显，确认后仅向 OpenAlex、Crossref 发送 DOI。清单变化重审。结果列于主张核查之后、缩略语附件之前，保留争议、恢复、未知和单来源状态，不进入共识或路线图。 |
| academic-paper/references/committee_correspondence_protocol.md 的 “An informal consultation does not count” | transform-revision-roadmap-parsing，adapted。要求明确的追踪、回复或重交需求。正式伦理审查按审查性质判断，排除同一机构的非正式咨询，机构已知但审查类型不明时先澄清。 |
| academic-paper/agents/formatter_agent.md 的 “Review Status” 和 “PDF (via LaTeX)”，academic-pipeline/references/{process_summary_protocol,reproducibility_audit}.md | generation-format-rendering，adapted。排版前核对获批正文和书目，未知或不一致由协调者集中确认。质量问题给警告，保留原文。按生成的 TeX 选择 Tectonic 或 XeLaTeX 和相应书目后端，配置 CJK，缺工具时交付 tex、bib 和构建说明。 |
| shared/contracts/passport/literature_corpus_entry.schema.json 的 “ID lookup (with title cross-check)” | check-citation-existence-verification，adapted。四份协议约束宿主观察的采集。无 arXiv ID 时跳过，有 ID 时交叉检查并回退查题名。离线重算不验证宿主是否真的检索。 |
| 同一字段的 “ID-keyed unmatched” | check-contamination-signals，adapted。保留跳过、不可达和题名检索的区别，污染信号不能替代存在性裁决。 |
| shared/cross_model_verification.md 的 “do not carry over” | check-collaboration-depth-observer，adapted。不能把旧模型的测量外推给另一个模型。removed：厂商推荐、凭据与传输命令只作源证据。仅协调者可在本次运行和节点的模型、内容类别与费用获确认后使用宿主原生子代理。 |

## 模式与流程权威

- deep-research 的 full、quick、lit-review、three-way-scan、fact-check、systematic-review 复核检索、来源评级及各自输出。review 核对报告诊断，socratic 保留提问路径。timeline 的脚本版本标注差异不产生执行授权。
- academic-paper 的 full、revision、citation-check 分开初审和复核。plan、outline-only、revision-coach 不隐式启动复核。abstract-only、lit-review 按写作质量约束，format-convert 独立消费所选原稿，disclosure 和 rebuttal-audit 保持各自输出。
- academic-paper-reviewer 的 full、quick、methodology-focus、guided、re-review 核对标准披露与证据类型。附件只在决策后处理。calibration 的限制见下表。
- academic-pipeline 的 end-to-end 和 resume_from_passport 都展示修订与排版的真实子图绑定。写作子图已有 citation_compliance_report，父图映射为 initial_citation_report。continue 继续修订，complete 解锁 citation-recheck。复核读最高完成轮次的稿件和回复，另交报告和 checked_manuscript。排版仅消费后者。流程由冻结图和人类 Decision 控制，正文一致性由协调者核对。
- sr-screener 八种模式均未改变。protocol 确认纳排规则，quick 限单人预筛，pilot 评估试筛，ta-screen 与 ft-screen 分别判断题录与全文，adjudicate 记录争议意见，audit 盲查排除项，report 分列记录、报告、研究。未引入未发布的导入修复。
- 变更能力正文检索 next-node、next-phase、proceed to、Phase 编号及 agent-team，未发现上游调度指令。机制检查的 flow_retained 为空。未将上游检查脚本接入运行时。

## 04 的非命中项

| 模式与锚点 | 语义判断 |
|---|---|
| reviewer full、quick 各一项 converted_only EIC Review Report | adapted。eic_agent 的显示名称为 Journal-Fit Reviewer，judgment-editorial-judgment 承接相同席位。 |
| reviewer calibration 的 gap FNR、FPR、gold set | gap。既有能力未实现冻结金标准实验、漏检率及误报率计算。保留 NOT_CALIBRATED，独立校准需求需另行设计，不能据文本命中声称已校准。 |
| pipeline end-to-end 的 flow Stage 1 RESEARCH | adapted。research-main 子图和 research-gate 承接研究阶段。 |
| pipeline resume 的 gap reset boundary、awaiting_resume、consumes_hash | removed。恢复边界由冻结图、节点选择和现有状态记录决定。护照不另设等待状态，也不能通过哈希消费授权恢复。 |
| screening protocol 的 gap eligibility criteria、missing inclusion and exclusion | preserved。screening-protocol 明列 stage-specific eligibility rules 与 ordered exclusion codes，protocol_template.md 规定纳排与待定。 |

## 非 ARS 来源的聚合复核（2026-12-23）

ARS 子模块、提取件与学术流程未变。复核上列模式与差异结论，语义判断沿用。Paper-Humanizer 图 0.2.0 将 review 的 humanization_revision_plan 同时提供给修订和验证。专利图保持七张，新增蒸馏为独立 Procedure。四个写作包和中文申报包见 audits/own-vendors 下 snapshot-94bf438 和 snapshot-e358703，专利审定见 audits/patent-disclosure-skill/snapshot-c314bf1c。聚合检查覆盖 77 个可用能力包。

## 审阅工作区复核（2026-12-25）

复核 `audits/own-vendors/paper-humanizer/snapshot-94bf438` 和 `audits/own-vendors/revision-master/snapshot-13e69610` 的语义记录。五个包更新审阅页面，其中两个写作包补充本地讨论指引。通用页面的讨论与 Revision Master 的确认范围保持独立，均未改变图的审批权限。更新能力对照页与图匹配统计后，两组包的规则覆盖率均为 100%，无新增输出缺失。

## 审阅工作区复核（2026-12-28）

`audits/own-vendors/paper-humanizer/snapshot-94bf438` 和 `audits/own-vendors/revision-master/snapshot-13e69610` 的通用审阅页更新为带全屏图件批注画布与视觉证据包的共享模板，Revision Master 保持纯审阅样式同步。ARS 上游、提取件和学术流程未变，既有语义判断沿用。

## 中途入口与修订轮次复核（2026-12-29）

对照 `academic-paper/agents/citation_compliance_agent.md` 的 “read the latest draft” 和
`academic-pipeline/agents/integrity_verification_agent.md` 的 “registered reference population”，
两项检查的资料来源判为 adapted。核对 `check-citation-format-compliance` 和
`check-reference-integrity-verification` 的 manifest 与 SKILL，确认中途进入时可显式交接
上游材料。引文复核仍需稿件、初审报告和修订回复，完整性检查仍需实际稿件。后续轮次使用
本轮产物。Paper-Humanizer 0.3.0 逐轮核验候选稿，修订与核验共用原方案，接受仍由人决定。

## 共享模板复核（2026-12-29）

对照 `audits/own-vendors/` 下 Paper-Humanizer 和 Revision Master 的本次复核，五个能力改用框架模板，判定为 adapted。逐一核对 pipeline 的 end-to-end 和 resume_from_passport，转换侧行数减少来自移出页面副本及调整交接指引。抽检 deep-research、academic-paper、academic-paper-reviewer 的 full 以及 sr-screener 的 protocol，原有节点、控制和上表的非命中判定不变。78 个能力的知识覆盖检查均通过，未发现新增流程调度指令。

## 结论

declared-fit-with-notes。增量义务已映射到上述材料、能力与图。旧有校准实验缺口仍在。离线验证不能证明宿主联网结果、真实编辑判断或特定机器上的 PDF 编译成功。
