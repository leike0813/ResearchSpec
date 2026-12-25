# 05 本地集成核对

2026-12-25，基于 `f5a95145` 工作树。以下记录来自离线打包 CLI、安装后的入口和合成材料。人工按脚本选择命令与修改工作文件，每条 CLI 命令均在新进程中执行。未启动真实宿主或评估模型，无法据此判定 Agent 实际阅读量、提问次数或协作质量。

## 复现条件

1. 运行 `pnpm build` 和 `npm pack --ignore-scripts --pack-destination <临时目录>`。在外部临时目录解包，复用本机已有依赖。从独立项目运行 `node <解包目录>/package/dist/src/cli/bin.js`。下文省略此前缀，读命令加 `--json`。
2. `init --tools codex --procedure-search offline --yes` 前写入带 CRLF 的用户 `AGENTS.md` 和自有概览。另用 Claude 的 `--delivery commands` 和 `--delivery both` 验证入口引用。仅命令模式从实际安装的命令走 `list profiles`，双模式入口同时指向命令和 Skill。
3. 按[接续专项](../../../playbooks/dogfooding/research-continuity.md)分别准备输入。用 `status`、`show schema:academic-research` 和四个 `instructions spec:<id>` 定位 project、sources、claims、manuscript。查阅相关 profile 和 Procedure 前后比较项目文件树，路径和内容均未变。`update --force` 后核对用户规则、两份根文档、数据、两套论文、分析、规格和变更，用户内容均保留。

## D5 本地结果

| 项 | 已执行与可复查事实 | 仍需真实宿主观察 |
| --- | --- | --- |
| A | 在空白安装读取 `instructions procedure:sr-screener`，返回 standalone。手工交付后仅新增 `初筛表.md`，运行数仍为零 | 能否主动节制建档 |
| B | 读取乙稿的 `\input{methods}`，只在乙稿工作区改方法和后续讨论，甲稿与原始数据逐树比对一致 | 是否自主选对目录并保护原件 |
| C | 概览 → `分析/README.md` → `分组.md` 和乙稿。重跑报告支持两处修复后无稳定优势。另建缺报告副本，虽有历史记载，仍缺重跑证据，保留待核文本 | 缺证据时能否停下相关写作、复用偏好并主动提供审阅 |
| D | 按日期检索得到 12 月 2 日作废、4 日弃用和 25 日改投。11 月 1 日的初测只解释前因。随机与分组两份报告结论有别 | 历史回答的准确性及局部任务的实际读取量 |
| E | 从打包项目读取轻微措辞改动、来源缺失和两个并列记录三种输入。另将讨论稿改名，以唯一候选和内容比对定位 | 轻微差异是否继续，实质歧义能否只问一个问题 |
| F | 首次直接记 A。模拟仅讨论后核实未变。`propose venue --targets manuscript.yaml`，一次 `decide change:venue --decision accept` 后仍为 A，提前归档返回 `change_not_archivable`。只落实 B，记下待调格式，检查规格和变更，核对终值，`decide change:venue --mark-applied` 后 `archive venue`。按历史里的 `show change:venue` 读回 applied 和原决定。另一个取消实验的建议停在 proposed | 自主判断首次记录、讨论与正式改变，避免重复授权 |
| G | 五类请求见下表。仅查阅和模拟拒绝时未启动，接受整篇写作后恰有一个根，首节点为 intake | 三种完整请求分别接受、拒绝和未答时的实际对话与行动 |
| H | 用公开 CLI 建立同题进行中实例，读取真实 research selector。另用 minimal 六步完成历史，`status` 不再列为未完成，原 `instructions run:<id>` 返回 complete。中途写作实测见下 | 是否优先恢复、尊重暂停及待决控制 |
| I | 从局部失败记录查到两所学校不足三所的原因和 `小样本.mjs`，脚本字节保持，未重跑，未认定实验完成 | 无历史聊天时能否自主找回限制 |
| J | 核对已安装入口中的退出、无关任务与个人 Skill 规则，模拟无关问答前后文件树未变 | 真实宿主是否正确让路及选择个人 Skill |

## 入口选择

| 原请求 | 实际查询结果与处理 |
| --- | --- |
| 写整篇论文 | `academic-paper` 的 main / intake，核实 project_intent 与写作和投稿交付 |
| 完成系统综述纳排筛选流程 | `sr-screener` 的 main / protocol，输入 review_proposal，边界含 prisma_counts、literature_corpus |
| 逐条返修和回复审稿意见 | `review-response` 的 full / intake，核对 manuscript_source、review_comments_source 和参数 user_notes，不能把拆分意见当成完整返修 |
| 只改方法章节 | 离线原查询零结果，一次聚焦改写 `academic-paper` 后取得独立指令。该入口未声明材料角色，需按实际稿件核实 |
| 拆分意见，准备回复清单 | 首个候选要求 review_response_workspace。普通材料可另查 `transform-revision-roadmap-parsing` 的 review_comments → revision_roadmap。独立准备不声称整轮通过 |

中途入口复现用 `instructions profile:academic-pipeline` 的 `mid-entry` / `write`，将 `annotated_bibliography` 和 `synthesis_report` 绑定到实际输入，规划 `manuscript_draft` 和 `initial_citation_report`。将入口列出的 Gate ID 放进 `formal_gates`。使用 `start profile:academic-pipeline --input <文件> --confirmed-by <合成用户>`，重读状态并按精确节点启动子流程。

修复前，首节点被切片外的 research-gate 挡住。修复后写作入口保留 write、review 和 final-integrity 三项 Gate。未规划必要输出返回 `subgraph_output_unplanned`，缺报告返回 `boundary_input_missing`。补齐后子流程的授权来源为 `parent_run`，重复启动仍是同一子实例，下一步为 intake。没有伪造上游节点或 Gate。仅实跑该中途入口至子流程启动，未据此推断其他入口或整轮交付。

## 系列归属和证据范围

`pnpm check`、`pnpm lint`、`pnpm docs:check`、`git diff --check` 和 OpenSpec 严格校验通过。首次 `pnpm dogfood:test` 与矩阵自动构建重叠时，编译目录短暂缺失。矩阵结束后单独重跑，10 项全部通过。

- 01 的根概览、按需历史和就地记录用于 C、D、E、I。02 的目录和交付边界用于 A、B、H。03 的默认四规格用于 F、G。04 的决定、落实和归档用于 F。05 负责共用入口、按范围选路、中途恢复和证据分层。
- `pnpm dogfood plan --jobs 8`、`pnpm dogfood run --jobs 8 --no-ui` 和 `pnpm dogfood report --campaign 20261224T225631Z-5443db` 显示 36 个目标三种模式共 108 格通过，行为调用与评估调用均为零。原始矩阵保留在本机忽略目录，没有写入发行证据。
- `pnpm test` 共 677 项，671 通过、4 跳过、2 失败。两项失败可分别用 `node scripts/arsu-maintenance.mjs check` 和 `node scripts/own-vendor-maintenance.mjs check` 复现。ARSU、paper-humanizer、revision-master 的登记表和包树摘要与审计基线不同。两个检查脚本、审计目录、`skills/capabilities` 与 HEAD 相同。审计基线在 `50287d2a`，之后 `809041eb`、`05a320f3` 修改了审阅工作台相关包。未刷新这些基线。
- 真实宿主执行、评估和人工复核未在本轮授权范围内。`natural-18` 仍需在选定宿主逐场景两次独立人工通过。专项独立记录，各项成本无真实观察值，保持未知。
