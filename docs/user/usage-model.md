# ResearchSpec 用户使用模型

## 先记住这张图

ResearchSpec 根据研究者这次要交付的成果选择工作方式。

```text
研究目标
  -> Navigate 核对项目概览和正式状态，按需查看相关材料，再选择能力
  -> 有相关未完成 Run 时，先按当前指令恢复
  -> 普通工作交付项目文件，持续任务在材料旁保留工作记录
  -> 完整流程优先推荐匹配的能力图，需要正式控制时必须使用图
       -> 等待用户明确确认入口，再启动并冻结 graph
       -> 按 node 执行能力；CLI 记录 run、node、Gate 和 Decision
```

这里有三个容易混淆的角色：

| 角色 | 负责什么 |
| --- | --- |
| 用户与宿主 Agent | 对话、选择入口、确认成本和关键决定、执行语义工作 |
| Procedures | 按激活包读取必要输入，产出论文、报告、评审等项目文件 |
| ResearchSpec CLI | 唯一负责 run、node、Gate、Decision 和 graph transition 的持久化 |

ResearchSpec 不调用 Agent API，不替代用户选择的 Agent，也不接管 Zotero 或论文文件。文件就是接口。

本文是用户进入、确认、运行、恢复、验证和结束学术研究、专利及软件著作权登记材料工作的产品级权威。架构、CLI、schema、
Skills、converter 与验收必须与本文一致。

## 1. 初始化只准备工作区

`researchspec init` 创建 schema `"2"` workspace、投影所选 Agent 表面和 preset profiles。它不会
开始学术工作，也不会创建 run。

新项目默认选择 `agents`，把 Navigate 放在 `.agents/skills/`。检测到的宿主只供选择。
MiniMax Code、Amp 和 Command Code 都能使用共享 Skill。选择 `minimax-code` 或 `amp` 时，
ResearchSpec 还会维护 `AGENTS.md` 中的项目规则。MiniMax Code 优先读取同级非空的
`CLAUDE.md`，也可关闭外部 Skill 或 `workspace-agents`。若创建 `AGENTS.md` 会遮蔽
Amp 已有的 `AGENT.md` 或 `CLAUDE.md`，初始化会保留原入口并提示。选择 `command-code`
并启用命令交付后，可用 `/researchspec-navigate`。Amazon Q CLI 的 Skill 发现未核实，
需要时可选择 Kiro。已有项目不会自动切换。
需要原生命令、项目规则、子代理或写作钩子时，用 `--tools` 指定支持这些能力的宿主。
依赖自动检测的初始化脚本也要显式指定宿主。可用 `researchspec list tools` 查看选项。

已有项目省略 `--tools` 时保留原选择，交互式重新初始化以确认的选择为准。
`init --tools` 替换选择，`update --tools` 追加宿主，`--tools none` 清空选择。
只要有宿主需要 Skill，所有扫描共享目录的工具都可能发现 Navigate 和已启用的七个 Zotero Skill。
需要专属目录的宿主还会收到相同内容的受管副本。Pi 在受信项目使用共享目录。
更新会移除未修改的 Pi 受管副本。若保留的同名本地文件优先加载，请先核对内容。
Antigravity 的命令位于 `.agents/workflows`。仅向支持命令的宿主交付命令时不写 Skill。
更新前可用 `researchspec update --dry-run` 预览。遇到同名用户文件或被修改的 Skill 时，
先备份并解决冲突，再更新。发现 Skill 不代表授权访问文献库或运行工具。

首次交互初始化会分行说明用途、下载量和共享缓存路径，再询问是否启用本地多语言语义发现。
确认后下载约 140 MB 的模型与 tokenizer，另加独立 CPU runtime，保存到用户缓存；准备过程显示
下载进度、目录向量生成和自检状态，已有资源会直接复用。项目仅保存 `procedure_search.mode`。非交互初始化默认
离线，`--yes` 本身不授权下载。显式 `init/update --procedure-search hybrid` 才准备或刷新缓存；
`offline` 使用内置检索。已有工作区省略该选项会保留选择。`--dry-run` 只预览，不下载或推理。

一次准备可在十分钟预算内切换到 GitHub Release 的同版本备用文件。交互准备失败会提供“重试”或
“暂时使用离线检索”，默认选择后者。主动重试有新的十分钟预算，暂时离线仍保留 hybrid 偏好。
非交互模式只执行一次准备，失败时回退离线。
`doctor search-cache` 可在任意目录查看共享缓存；显式 `--clear` 清理时另行确认，影响所有共享
该缓存的项目，但保留各项目的模式选择和研究文件。详见[缓存与恢复](procedure-discovery.md#缓存与恢复)。

在已初始化的工作区里，研究请求同时适用于 Navigate 和个人 Skill 时，默认先用 Navigate。
明确指定个人 Skill、要求跳过 ResearchSpec 或处理无关任务时，按用户的选择和宿主原有方式处理。
升级 CLI 后，在已有工作区执行 `researchspec update` 可刷新受管入口，个人 Skill 保持原样。

### 整理或接入已有项目

先确认项目根目录。普通研究目录经同意后用 `researchspec init` 接入。已有 schema "2"
项目（包括 v0.1.x）可以直接说“整理这个项目”或“实验目录太乱了，看看哪些文件还在用”。
“想把论文插图放到一起，怎么避免断链？”也属于材料整理。只要求盘点或方案时，文件和研究记录都保持原样。
同一项目里，“帮我整理这段 JS 代码”仍由宿主处理。
主 Agent 按需调用 `workspace-organization`，先说明依据、检查范围、拟移动的材料与相关引用。
可以只恢复概览、研究历史和材料旁的工作记录，也可分批重组目录或治理过期文件。
批准一批后按范围执行，删除和覆盖另行确认。恢复时核对实际文件与记录，保留现有有效 Run。

旧入口不可用时，在项目根用新版 CLI 运行 `researchspec update --migrate-workspace --dry-run`。
核对转换范围后再用 `researchspec update --migrate-workspace --yes`。转换只涉及受管工作区
和项目级入口。历史流程只作证据，新流程需核对入口、输入和授权。普通更新不会触发转换。
详见[整理与旧项目恢复](workspace-organization.md)。

已核实原生项目规则的宿主还会收到简短的研究任务入口约定。约定独立于 `skills`、`commands`
或 `both` 交付模式，并只引用实际安装的入口文件；
未核实规则路径的宿主保持现有显式发现方式。安装只证明静态投影，不能证明宿主会在真实会话中主动
触发能力。各宿主机制、路径和文档依据见[项目入口矩阵](agent-entry-matrix.md)。

如果 `init` 或 `update` 提示 `navigate_command_only`，该宿主只收到 Navigate 命令，
项目规则支持情况尚未核实。在宿主的命令或工作流菜单中选择提示路径对应的 Navigate 入口，
再输入原始请求。希望宿主也能通过 Skill 发现它时，可在项目根运行
`researchspec update --delivery both`。此设置适用于项目中所有已选宿主。

经审查的宿主还会默认收到项目级写作 guard。`init/update` 把完整 guard 与无依赖 publisher
投影到 `researchspec/hooks/paper-humanizer/`，并在宿主原生 hooks 配置中只登记归属
ResearchSpec 的注入条目，`skills`、`commands`、`both` 三种交付模式行为一致。
`init/update --paper-humanizer-guard on|off` 持久化选择；省略时保留当前值，没有该字段的
schema 2 workspace 视为 `on`。用户已有 hooks、settings 和宿主 trust 不被修改，也不会被
自动确认；`status`、`check`、`doctor` 只检查静态安装与漂移，不证明宿主真的加载 guard。
宿主支持范围、协议与前置条件见[写作 guard 协议](../developer/paper-humanizer-hooks.md)。

```text
researchspec/
  config.yaml
  tool-installation-manifest.json
  hooks/paper-humanizer/
    guard.md
    inject.cjs
  profiles/
  specs/
    project.md
    sources.yaml
    claims.yaml
    manuscript.yaml
  changes/
  runs/
```

工作区使用协议 `"2"`。内置研究规格集合 `academic-research`（定义版本 1）描述四份稳定规格的用途、
路径与空模板。文件的字段和相互引用仍按工作区原有规则校验。无需选择集合、迁移或按顺序填写。
四份规格只保存已确认的研究承诺。

| 文件 | 图输入引用 | 内容 |
| --- | --- | --- |
| `project.md` | `specs.project` | 研究问题、范围、边界、方法立场和贡献 |
| `sources.yaml` | `specs.sources` | 采纳的来源、标识、用途和限制 |
| `claims.yaml` | `specs.claims` | 主张措辞、强度、证据和适用范围 |
| `manuscript.yaml` | `specs.manuscript` | 体裁、语言、读者、期刊、结构与交付格式 |

不确定要查哪份规格时，先看四张用途简卡。确定相关规格后，按需查看单项指导。同一会话可以复用已知的用途提示。

```bash
researchspec show schema:academic-research --json
researchspec instructions spec:claims --json
```

简卡里的 `path` 相对于 `researchspec/specs/`。单项指导给出相对于项目根目录的 `project_path`，
请打开对应文件核对实际承诺。`template` 是空白示例，不能据此覆盖已有文件。两条命令都不授予写入或推进流程的权限。

- **先定期刊**时，查 `manuscript` 即可。来源和主张可以留空，其他交付要求也可以待定。
  首次确认期刊后，直接记录已确认的期刊并检查 `manuscript`；改变已确认期刊才需要项目变更。
- **摘要突出贡献**时，先核对 `project` 的预期贡献、`claims` 的措辞和适用范围、`manuscript` 的目标读者。
  涉及证据时，再沿 `supporting_source_ids` 核对相关来源。证据不足就写明限制。`tentative` 描述证据强度，用户是否接受这条主张要另行确认。
- **筛选几百篇候选文献**时，先保留在工作书目或获准使用的文献库中。只把正式采纳、需要跨阶段追踪的来源纳入 `sources`。

候选研究问题、暂定观点和草稿提纲留在 `researchspec/` 外的普通工作文件中，可自由迭代。判断一项
修改是否需要项目变更，先看已有承诺和用户授权范围，不把空字段当成没有承诺，也不把已填值都当成
用户决定；研究事实仍须有证据。

| 情形 | 处理 |
| --- | --- |
| 探索，如“改投会怎样”“可能更合适”“比较两刊” | 在工作材料中比较，不修改稳定规格 |
| 普通维护：首次确认研究问题、期刊或主张，补录已确认限制，修正标识，增加不改变支持强度的证据 | 有依据时由主 Agent 直接编辑相应范围并检查 |
| 实质改变且用户已明确决定，如“以后都按该刊要求”“取消第三个实验”“仅接受实测数据” | 建立最小项目变更，记录该决定，按原范围应用，不重复确认 |
| 实质改变待决定，如改研究问题、因果改相关、撤销结论、改变核心方法、结构、来源政策或放宽限制 | 先给依据、选项和影响，取得决定后再应用 |

“同意刚才的方案”只覆盖唯一可辨的当前版本和目标。候选不唯一、内容已变化或出现新的重大后果时，
只询问新增的不确定项。不通过关键词或 CLI 推断授权，不替用户编造姓名、理由、时间或隐含同意。
审批只覆盖当前研究项目变更，不能代替 Gate、分支、异模型、插件、外部执行、删稿或重跑实验授权。
浏览器批注、worker 回报和自动检查均无决定权。

项目变更由用户拥有的 `researchspec/changes/<id>/change.md` 承载，记录差异、理由、影响、待决范围和
应用结果。主 Agent 可维护正文，状态和决定由 CLI 写入。`design.md`、`tasks.md` 和 `delta.yaml` 按需随包生成。
`delta.yaml` 只用于校验来源与主张的增删改，决定前预演 ID 和引用，落实后核对终值。接受提案时按以下顺序完成工作。

```text
propose -> decide -> 主 Agent 实际编辑 specs -> check
  -> decide change:<id> --mark-applied -> archive <id>
```

- `accepted` 只记录用户的决定，目标规格保持原字节，此时不能直接归档。
- 只有主 Agent 核对所有目标和引用、实际完成编辑并通过检查后，才可执行
  `decide change:<id> --mark-applied`；该标记沿用原决定并进入 `applied`，不替代用户决定。
- `applied`、`rejected`、`superseded` 由主 Agent 主动调用 `archive <id>` 收尾，正常路径不要求用户
  再下达归档指令。归档移到 `changes/archive/<id>/`，保留原决定和证据，不修改研究材料。
- `draft`、`proposed`、`deferred` 和 `accepted` 保持可发现。暂缓记录等待新的明确决定，不自动改写
  或归档；后续修正已落实承诺时创建新的项目变更，不覆写历史决定。

高影响批注若要改变范围、主张、结构、来源政策或工作流语义，应在后续处理中关联对应
项目变更，接受前不得擅自修改稳定承诺；只涉及措辞、格式、解释或证据组织的批注无需项目变更。
准备页面、选段讨论和批注本身保持只读，提交后只写冻结审阅结果；批注和审阅结果仍是建议性材料，
不构成正式决定或执行授权。中断后从当前变更包、目标文件、工作记录和 `instructions` 恢复，
已明确决定的范围不重问；已落实的操作不重做，归档失败修复冲突后只重试归档。

## 2. 从一个入口按需选择 Procedure

用户通常直接描述研究目标，不必先记 CLI 或内部 selector。例如，即使装有个人 `humanizer`，
说“帮我去 AI 味”也应先由 Navigate 检查相关未完成任务。新改稿任务走 `paper-humanizer`，
先确认启动，再审阅方案，方案获批后才改稿。只问“哪些段落像机器写的”时，做只读诊断即可。
说“用我安装的 humanizer 来改”则直接尊重这个选择。

未初始化、无关任务、明确退出或指定其他 Skill 时尊重宿主和用户选择。只问解释时按需读取即可。
在已初始化项目，先核对概览、`status --json` 和实际材料。只有相关且未完成的 Run 优先，
按其精确 selector 恢复。用户要求暂停时保留待决控制，不通过普通交付推进。

| 本次请求 | Navigate 如何处理 |
| --- | --- |
| 试几种模型、调查异常、做综述或分析报告 | 普通工作。可跨会话、跨 Procedure 交接文件 |
| 只改方法章节、拆分审稿意见、准备返修清单或查漏 | 按指定范围完成，即使收到整篇稿件也不自动扩大任务 |
| 完成整篇论文、系统纳排、全面同行评审及修订、逐条返修和回复 | 优先核对匹配的 Graph，说明收益和代价，等用户确认 |
| 要求正式 Gate、Decision、并行汇合、子流程、修订轮次或审计状态 | 这些保证只能由合法 Graph 提供 |
| 拒绝推荐、缺少适用入口或材料 | 说明缺口及无法提供的保证，只继续获准且独立成立的部分，不宣称正式完成 |

意图模糊、跨能力或涉及完整流程时，先查生成的 ARSU 路由参考。仅安装命令时通过
`list profiles --json` 和 Procedure 检索比较候选。用 `instructions profile:<id> --json`
核对实际入口。独立任务按需分三步加载 Procedure。

```text
list procedures --query <意图> --json
  -> show procedure:<id> --json
  -> instructions procedure:<id> --json
```

`list` 只返回紧凑卡片，`show` 返回单项元数据，`instructions` 才加载完整 Procedure、资源引用和
激活包。发现可以在 workspace 外只读执行；激活要求当前 schema 2 workspace。

卡片同时说明当前工作区是否满足静态选择条件、是否需要选择插件域，或选中域是否不可用。
这些信息辅助选择，不代表安装 consent 或完整执行许可；激活时仍核对当前契约。

Navigate 首次检索直接提交用户原始请求，保留中文、英文或混合语言，并按用途及声明的输入输出角色
判断候选。没有合适候选时，最多改写一次。仍不匹配时，标明哪些工作由宿主独立完成。
离线检索使用 Unicode 分词、内置中英概念词表和字段
加权 BM25；hybrid 再融合本地多语言向量排序。精确 ID 优先。结果说明匹配依据、请求和实际检索
方式及回退原因；排序相似度不能证明能力适用。空白、标点或仅停用词的显式查询会报错，正常查询
无匹配返回空列表；省略查询才浏览目录。模型未就绪或推理超时自动回退离线。
混合查询可通过用户私有的本地通信复用推理进程，空闲 60 秒后退出。查询不联网、不写缓存，
`status/check/doctor` 仅静态检查；准备、缓存位置与恢复方式见[Procedure 发现](procedure-discovery.md)。

不需要正式流程控制的普通任务使用 standalone 模式，持续工作也可留在此模式：Procedure 只能写
`researchspec/` 外的普通项目文件，完成时把路径返回调用者，不创建或修改 run、node、handoff、
Gate 或 Decision。恢复普通工作不需要 graph。

普通任务遇到材料不明、文件交接或恢复时，可以按需调用只读材料检查：
`instructions procedure:<id> --input <材料.yaml>` 携带显式输入和计划输出，
`check procedure:<id> --input <材料.yaml>` 核对实际交付。材料包含可选 `inputs`、`outputs` 数组；
输入可以是 `role` 与普通项目文件 `path`，或 `role` 与内联 `value`，输出是 `role` 与 `path`。
省略数组表示未检查，空数组表示检查声明的缺项。检查只报告角色与文件事实，不判断学术充分性，
不运行包内脚本、不生成工作流状态，也不是执行前必须取得的凭证。

缺材料时只暂停依赖它的工作，说明影响并询问具体缺项；独立部分可以继续，部分成果应明确限制。
普通 Procedure 之间可以显式传递材料。没有现成角色衔接时，Agent 核对内容、解释用途与证据限制，
可用原生能力转换或继续；不能把未满足的 Procedure 契约描述为已经满足。

### 研究文件放在哪里

先区分读取、新建、原位修改和交付。请 Agent 分析原表，只授权它读取这份表。若明确要求修改
`chapters/method.tex` 和 `references.bib`，修改范围就限于这两份文件。引用核对表可在相关工作目录新建。
目录存在、材料可读或检查通过，都不授予覆盖权。

在用户授权、安全边界与专用包契约允许的范围内，主 Agent 依次考虑本次指定位置、已确认的项目约定或
交付要求、当前活动在用的工程和工作记录、其他用途已核实的目录。先看概览与项目说明，再有限查看顶层和
相关子目录。沿用中文、嵌套或改名的目录，允许一处兼有多种用途，也允许不同论文各有工程。按内容区分
`papers/`、`references/` 和 `reading-notes/`。仍有多个候选且选错会影响工作时，只问一个具体问题。

没有合适位置时，首次写入才按需建目录。空项目只做文献筛选，可以只建 `literature/`。

| 推荐位置 | 适用材料 |
| --- | --- |
| `data/` | 原始数据、衍生数据与说明，分开保存原件和处理结果 |
| `literature/` | 书目、全文、筛选表与阅读笔记 |
| `code/` | 跨活动复用的代码 |
| `experiments/` | 实验配置、专用脚本、批次、结果和方法记录 |
| `manuscript/` | 稿件工程及其图表、引用和构建文件 |
| `work/` | 无专属位置的探索和综合工作，按研究目的组织，如 `work/model-comparison/` |
| `outputs/` | 可独立交付的报告、出版版本和发布包 |
| `work/scratch/` | 可重建的调试材料、一次性转换和工具输入，也可用活动内部的临时位置 |

同一研究跨会话、Procedure 和 Run 复用原位置，新模型可在原比较目录增设子实验。没有初步成果时
无需先列文件计划。授权范围内可以随研究增加中间表、图或附录。临时结果成为依据时，将有用材料
保留在长期位置并更新相关记录。概览只收录重要位置和用途。保留已有文件，不自动清理、搬迁或重组。

根目录只新增研究上下文、用户明确指定或工程和工具必需的文件。临时脚本、计划和工具请求文件随活动
存放。遇到只读区、越界、符号链接、敏感材料或未获许可的覆盖，先保护原件。专用包支持指定位置时
传入安全目标，不能满足必要约束时说明冲突，只暂停相关操作。改变已确认的交付承诺仍走项目变更。

例如，在已有的 `thesis/` 工程中复核方法章节，可以用下面的普通材料绑定把审阅范围交给 reviewer。

```yaml
inputs:
  - { role: manuscript_draft, path: thesis/chapters/method.tex }
outputs:
  - { role: claim_audit_report, path: work/revise-method/核查.md }
```

需要检查时，可将绑定保存在 `work/revise-method/review.yaml`，按工作进度选择相应命令。

```sh
researchspec instructions procedure:check-claim-faithfulness-audit --input work/revise-method/review.yaml --json
# 审阅完成后，用实际返回的路径核对
researchspec check procedure:check-claim-faithfulness-audit --input work/revise-method/review.yaml --json
```

计划路径可以尚不存在。交付时主 Agent 核实角色、版本、读取范围、实际产物和证据限制。
若核查报告缺失，先交代已有结果及缺项。加 `--strict` 只改变本次检查遇到警告时的退出结果。
reviewer 只写核查报告。若现有 packet 无法表达修改授权或目标，主 Agent 在当前会话完成该部分。

### 写稿前的讨论与准备

新写稿或实质性改稿时，Navigate 先检查现有稿件、来源、已确认要求和相关工作记录，再与用户讨论
尚未明确的目标、读者、研究问题、主要论点、范围和修改方向。直接指定 Procedure 或图节点也沿用
这一准备过程。发现能力、只读检查和探索性提纲可以先做；完成准备后才写入依赖这些选择的正文。

写稿前须明确工作源格式、最终交付形式、期刊或通用要求，以及引用规范。Agent 先复用用户已确认的
信息，只询问材料无法解决的选择；Markdown、APA 等可以作为建议，须由用户接受或明确授权 Agent
选择。当前文件扩展名说明已有源格式，不代表用户同意改变交付要求。

Agent 将主要论点与实际证据对应，检查反证和限制，再按缺口调研。已有材料充分时无需重复外部检索；
来源或工具不可用时，说明影响，与用户对齐缩小论断、略去内容或保留明确的暂定范围。材料不支持的
主张不能靠模型记忆补齐。开始正文前，向用户对齐论证或修改方向、证据依据、未决限制及交付要求；
适用的既有确认可以直接复用。

这些讨论由主 Agent 承担。委派前通过现有材料绑定或已解析输入传递必要的已确认要求，无法传递时
保留在主 Agent 执行。持续工作的记录保留要求、审阅偏好和证据限制，以便恢复时核对复用。少量且不改变
含义、论点、结构或交付的措辞修改采用简化准备，无需完整访谈或新一轮文献检索。

推荐完整流程或需要正式控制时，先核实入口。

```text
status --json
  -> instructions profile:<profile-id> --json
  -> 选择 entry 与 entry node
```

Profile entry 是用户意图与能力图之间的正式接点。五个 ARSU 工作流通过 `route_ref` 绑定 routing
catalog；独立的扩展 profile 可以直接使用自身声明的 entry。`instructions profile:...` 会返回
route 或 profile 摘要、可选入口节点、前置条件、边界输出、Gates、Decisions 和成本提示。Agent
不能只凭相似文件名或记忆拼装入口。已有文献和分析时，可核对 `academic-pipeline` 实际开放的
`mid-entry` 写作入口。重新验证前提和角色绑定，复用已有成果，不补造上游完成记录。

固定用户可见 Agent 表面只有 `researchspec-navigate`。它的 `SKILL.md` 包含可独立执行的完整控制
流程，并按需读取同目录下由 canonical renderer 生成的 `references/cli-handbook.md` 与
`references/arsu-routes.md`。五个 ARSU 工作流、其余三个 Companion、注册的 core capability 和
plugin extensions 都属于隐藏 Procedure inventory；它们从已有 registry 即时派生，不投影进宿主
Skill catalog。可选 Zotero Adapter 仍增加七个显式 Skills。

筛选系统综述文献时，可交给 Navigate 一份研究方案、数据库导出文件或待核对的排除表。
少量题录可以直接做单人初筛。需要双审时，先确认纳排标准，并用团队独立标注的试筛记录校准；
两名筛选者分别判断，之后再合并、处理分歧和复查共同排除项。全文排除记录须注明页码、章节和理由。
尚有待判记录或必需复查时，PRISMA 计数标为暂定。导出的文献集可交给写作流程。

专利工作使用相同的 Navigate 入口。专利检索、阅读、对照表、地图、政策研究、审查意见答复、
论文与专利比较，以及专利情报辅助论文都可以直接使用。交底、申请、案卷和研究转专利首次使用时，
Navigate 从 Procedure 目录识别任务，预览「知识产权材料」工具域的安装并取得同意，再加载指令。
恢复缺少该域的已有案卷时，先确认安装，再读原运行和节点的当前指令。普通文件索引承载
材料与交付，Obsidian 和本地地图是可选投影。默认中国管辖区，docket 三轮预算在入口摘要中说明；
每轮继续/结束 Decision 以及所有正式 Gates 仍分别确认。具体入口和依赖见[专利任务](patent-workflows.md)。

准备发明、实用新型、外观设计或 PCT 中国国家阶段申报材料时，使用同一工具域的独立 Procedure
`generation-chinese-patent-filing`。它可读取现有 `application_bundle` 普通文件索引，交付适用
文书与本地核验记录。浏览器协助须另行确认官方站点、当前案卷及材料范围，并在申请人认证后止于
草稿预览。域安装、更新和材料交付见[专利任务](patent-workflows.md)。

用户明确需要软件著作权登记材料时，Navigate 可提议安装同一个「知识产权材料」工具域的 R11 Procedure。
论文中介绍软件或提及其登记情况时，继续使用论文流程。同时要求两项交付时，登记材料在独立案件目录制作和复核。
需要完整登记流程时先检查适用的 profile，域安装、graph 启动和浏览器协助分别确认。
申请人负责身份核验、声明、签章和正式提交。见[软件著作权登记材料](software-copyright-materials.md)。

用 `researchspec list tools --limit 50 --json` 查看 `native_roles`。Codex、Cursor、CodeArts、
iFlow、ForgeCode、Rovo Dev 和 Kiro 标记为 `withheld`，由主 Agent 直接完成工作。
更新时会移除未修改的旧角色，保留并报告本地修改。标记为 `available` 的宿主会收到 `researchspec-executor` 与
`researchspec-reviewer`。它们不增加 Skill、Command 或 Procedure，也不能自行接单；只有当前
activation packet 明确推荐相应角色时，Navigate 才考虑委派。纯 LLM 的 checker/observer 默认用
Reviewer 获得独立上下文；producer 只在隔离或并行确有帮助时用 Executor。`mixed`、`script`、
无输出参考程序和协调程序留在主 Agent。
无法确认角色权限时由主 Agent 直接处理。宿主选择控制文件写入范围，其他客户端仍可能
读取 `.agents/agents` 等共享目录中的角色。委派前检查当前客户端实际授予的工具权限。

每个 worker 只执行一个 packet，只写声明的普通输出，不能调用 ResearchSpec mutation command、
询问用户、选择模型或继续委派。它返回 Procedure hash、输出路径、检查结果和 blocker；Navigate
校验后才串行执行 `advance` 等 CLI mutation。worker 回报本身不改变 run、node、Gate 或 Decision。

## 交互式审阅交接

交付初稿、修改方案或修订稿供审阅前，以及实质性改稿首次需要用户判断时，主 Agent 主动推荐浏览器批注，
同时提供对话审阅选项。即使没有预置批注也要询问。用户选择
浏览器后才准备冻结页面；适用的当前任务偏好直接复用，少量措辞修改可留在对话中。未答复不视为
选择。独立 Procedure 和图流程均适用，浏览器始终可选。

当前 Procedure packet、profile、node、Gate 或 Decision 的 instructions 可提供 `review_workspace`，
它说明可用协议和资源，不代表用户已选择。普通稿件、drafting、roadmap 和 patching 使用现有
`annotation-intake` v2；有实际注释候选时投影其证据，没有时可以提供零 Agent 项的正文批注。
通用稿件审阅覆盖 Markdown、纯文本、Quarto、HTML、LaTeX 单文件及项目、DOCX 和 PDF。
单语 PDF 默认打开冻结原页，保留页码和可核对的文字层。扫描页可做区域批注，不执行 OCR。其他格式默认重排。
只有作者确认现成 PDF 对应这份 LaTeX 源稿时，才在准备时使用 `--linked-pdf FILE` 同时冻结二者。
不按同名推断、不编译，也不把页面位置当成源码行号。无法可靠提取时应说明具体限制，再选择区域、文本或对话审阅。
双语审阅时原文和译文逐段配对，双方均可批注，结果保留语言和对应关系。
确认使用浏览器后，Agent 按 `review_workspace.prepare_args` 准备稿件，核对无法解析的图片、公式和未展开的引用。通用准备会自动嵌入稿件引用且路径可读取的本地图片，不需要逐张手写 `--source`。
普通稿件也可通过 `researchspec show procedure:academic-paper --json` 查看入口。准备工具只保存冻结件，
返回启动参数。用户无需安装本地 JavaScript 包或编写脚本。

通用审阅的稿件身份只在当前项目内有效。主 Agent 从已有材料、README 或交接记录核对明确关联，改名、修订、换格式和同稿另开审阅时沿用已确认的前驱。首次绑定项目主稿时可读取实际稿件规格，独立新研究由程序分配身份。只在关系仍有歧义时询问是否延续原稿。准备后在适用的工作记录中保留稿件引用与工作区相对路径，供下一次核实。稿件身份不延续草稿、网络授权或处理状态，不能替代源文件核对或正式确认。

作者明确选择跨轮追踪时，主 Agent 说明同一链接可见历次意见摘录与处理说明，再从当前核实稿建立系列。每版可多次完整提交。后续以本版实际回执为依据，按编号核对新增、修订、撤回和未答意见，提供逐条处理理由及修改位置。保留未交草稿后再发布新稿。只有作者明确提交的核对才会确认解决或退回。此处版次和核对结果独立于 Graph 的正式修订轮次、Gate、Decision 与 Revision Master。

历史全文需单独授权。主 Agent 先列出要共享的版本，说明所有持链者都能保存副本，得到作者确认后才开放同一系列内选定的版本。新稿发布后须重新选择共享范围。对比由程序在浏览器内完成，历史侧只读。讨论、批注和核对留在当前稿，差异不代表候选已接受或问题已解决。

两套工作台使用相同的任务授权和回执机制，各自保留会话。任务首次创建审阅会话时，主 Agent 一次说明仅本机、
可信局域网以及通用局域网可选的讨论开关并等待选择。本机只监听 `127.0.0.1`。通用本机审阅默认开启选段讨论，
且不接受 `--discussion`。
局域网只绑定一个本机私网 IPv4 地址，首次启动使用 `--scope lan --address PRIVATE_IPV4`。Agent 须说明 HTTP
未加密，地址、链接和授权跨暂停、重启、刷新及后续发布保留，持有局域网链接且网络可达的人也能读取
后来发布的冻结稿件并提交反馈，直到撤销。

通用 `review-workspace.v2` 的局域网首启还可选 `--discussion on|off`，与网络范围在同一次选择中告知。
新授权未明确选择时默认仅审阅，旧局域网授权保持仅审阅。启用前须说明持链接且网络可达者还能提问、读取回复并消耗模型额度或费用。
只有通用审阅接受该参数，Revision Master 禁止显式传入 `--discussion`，也不提供浏览器讨论。恢复、刷新或发布
不能更改讨论范围，改变网络、地址或讨论范围前须执行 `--session ID --revoke` 并重新取得选择。

通用 `review-workspace.v2` 的在线本机或可信局域网新会话还可单独选择 `--draft-sync on|off`，默认关闭，
与讨论、历史授权互不影响，旧授权不会自动升级。启用前，主 Agent 须说明 HTTP 未加密，持链接且网络可达者
可以读取或改动当前稿的未提交草稿，并取得明确同意。暂停或重启沿用同一授权和草稿同步设置；改变设置、
网络或地址，或结束审阅前，须先提醒作者备份未交内容，再执行 `--session ID --revoke`；需要新设置时
重新取得选择并创建新授权。
离线 HTML 与 Revision Master 不提供草稿同步。

首次 `session_args` 加 `--scope local|lan [--address IP]`（通用局域网另可加 `[--discussion on|off]`，
通用在线新会话另可加 `[--draft-sync on|off]`）后输出
`review_ready` 的 `session_id`、`url`、`cursor`、`discussion` 与 `draft_sync`，后两者反映实际可用性。暂停或重启
使用 `--project-root ROOT --session ID --resume`。新准备 `session_args` 加 `--session ID --publish`
在同一固定地址发布当前冻结稿。仅等待结果时使用独立后台 `--session ID --wait-once [--after CURSOR]`，
输出 `review_saved` 后退出并给出下一游标。只有宿主能在后台命令完成时唤醒 Agent 才使用该等待方式，否则在
用户返回后直接读取固定文件。完成审阅或改变网络、地址、讨论或草稿同步设置前，先提醒作者备份未交草稿，
再执行 `--session ID --revoke` 并丢弃链接。
网络或范围变化必须重新取得选择并创建新授权。

本机通用审阅和显式开启讨论的可信局域网通用审阅支持[选段讨论](review-workspace.md#选段讨论)。当
`review_ready.discussion` 为真，主 Agent 用一次 `--session ID --wait-discussion --after CURSOR` 同时等待提问、局部改稿请求和提交回执。
优先使用宿主后台完成通知，无法唤醒时在当前会话保持阻塞等待。联合提问可同时引用最多三处额外同发布定位，
并可通过 `parent_id` 延续当前议题；`user_note` 只是未验证的用户草稿，不代替已保存的批注。只有处理
`review_saved` 才推进游标，提问、回复、重连或 `discussion_ended` 都不推进。问答只用于解释和形成修改意见，
仅显式选择目标并保存的批注进入审阅结果，聊天记录不随结果提交。协调命令只在本机回环可达，浏览器没有
Agent 凭据。结束讨论或所有页面断联 15 分钟后，审阅授权继续有效，撤销授权会结束等待并使旧链接失效。
换稿或重启服务后重新开始讨论。离线文件、仅审阅的局域网会话和 Revision Master 不提供讨论，但保留原有
批注、提交或离线导出。

作者可在回复下[预览并请求局部改稿](review-workspace.md#请求局部改稿)。`revision_request` 不推进游标。
主 Agent 必须在主机可信对话中展示本次请求、基线、源文件、精确差异、影响和写入目的地，逐次取得本人确认。
拒绝、未答复、取消、授权失效或范围变化均不得沿用原决定。默认另存，写前复查来源与目标，写后核对范围外内容。
稳定主张变化仍须走项目 change，正式修订沿用真实路线图和 2.0 补丁契约。Gate、Decision 和其他授权各自独立。
另行确认后才发布同篇新稿，不自动解决意见。中断后核实已有产物，只恢复缺失步骤。

草稿默认只保存在当前浏览器，按工作区和冻结快照隔离。通用在线会话经单独同意开启草稿同步后，当前发布
的未交编辑内容和按块、侧别相对定位的阅读位置可在同一授权的设备间接续。主机只在
`~/.researchspec/review-sessions/<ID>/draft.json` 保存一份私有暂存，不写入项目、`results/`、回执或
游标，撤销或任务完成时清除，浏览器副本保留。换稿后原发布身份不能访问旧草稿，新稿首次保存会替换暂存；
旧稿内容只在原工作区和快照的本地副本中恢复或提前另存，不混入新稿。旧本地草稿与主机草稿不同时必须先由作者选择备份、
载入主机版本或明确覆盖最新基线，重连先重读主机；版本冲突保留两份供明确选择，保存时间不参与胜负。
字体、绝对像素滚动和其他界面偏好不传递，也不按稿件身份或跨系列合并。草稿暂存和读取不触发提交、
回执、等待器或模型；只有作者显式提交才写入正式结果，待确认提交须先核对原提交 UUID 回执，再由作者
决定是否重试。

通用 `review-workspace.v2` 与独立的
`revision-master-review-workspace.v1` 都无需手动导入 JSON。通用工作区先保存为 `workspace.json` 再
启动，revision-master 会话使用原始包模板，准备 API 返回的嵌入版 HTML 只作离线备用。通用页面在暂停输入后保存草稿，
连续编辑时每 5 秒保存一次，包含未完成的批注；默认保存在当前浏览器，单独开启草稿同步后按上文暂存到主机。正文采用紧凑段距，支持对同一来源同一侧的连续正文跨段批注，
重选时确认新范围才更新目标。同一段落内可拖动文字选区端点，支持在图片上添加点、矩形、箭头和自由画笔标记。用户显式提交后，服务校验保留的工作区并在
`workspace.json` 同目录写入 `result.json`，完整历史写入 `results/<submission-id>.json`，页面显示约定
路径供 Agent 读取。清晰标注的备用下载和离线 HTML 仍可用，提交失败不会自动下载。固定端口冲突时报告
而不静默换地址。
revision-master 工作台承载四个交接点：

- comment atomization 完成后审阅意见覆盖与遗漏；
- workboard 计划完成后审阅整块工作板；
- 执行过程中审阅当前 active 策略；
- 每个图谱轮次接近结束时审阅本轮改稿与回复。

工作台只保存浏览器本地草稿，不提供草稿同步，并提交建议性结果。内部确认是显式的：`coverage` 绑定完整意见映射，
`board` 绑定整块工作板，`strategy` 绑定当前策略候选及其依赖；round 只有独立的 seen 标记与反馈。
访问页面、提交结果或标记 seen 都不产生确认，实质未决反馈会让对应范围保持 pending。

结果按范围接收：Agent 用独立留存的快照校验结果，并比较每个 scope 的语义依赖与已捕获材料。
依赖未变的独立 scope 可以接收；变化、有歧义或无法评估的 scope 显示差异并继续 pending，处理
较早反馈会触发对剩余受影响范围的重新评估。语义写入与其成功处理记录在同一个任务 SQLite 事务
内提交，准备与检查保持只读，未变的重复反馈不重复写入。Agent 可以显式等待下一次成功提交，默认
十分钟且可取消；等待只接收，不应用反馈。正式 Gate verdict 与 Decision choice 仍在对话中单独取得
人工确认，并只能通过 CLI 变更；接收服务不改动手稿、捕获源文件、SQLite、graph、handoff 或
`researchspec/`。
浏览器不可用时，同一审阅可在对话中按相同边界完成。

这条路径不增加入口 Skill、公开命令或图谱授权，也不改变 standalone 与 graph 的选择规则。

## 无需旧聊天也能接手研究

在已初始化的项目中开始研究时，Navigate 先运行 `researchspec status --json`，读取项目根部可用的
`RESEARCH.md`，再按请求核对相关规格、工作记录和真实文件。没有概览时，从项目说明和相关材料入手，
无需遍历项目或补写全部历史。局部改稿通常只需查看对应章节和依据。

| 想了解什么 | 去哪里看 |
| --- | --- |
| 研究什么、做到哪里、哪些结论仍有局限、当前材料在哪里、下一步做什么 | 根目录 `RESEARCH.md`。保留简短现状和相对链接，把细节留给相关工作记录 |
| 当初为何改变路线、哪些结果已被推翻 | 根目录 `RESEARCH-HISTORY.md`。按主题、日期或近期相关事件查找，用日期标题记录重要事件、原因、影响和可查依据 |
| 如何继续某项工作 | 材料旁的 `README.md` 或已有等效报告。保留目标与交付偏好、输入和输出用途、进展、证据限制、未决问题、下一步和相关 run selector |
| 哪些范围、主张和要求已经确认 | `researchspec/specs/` 和相应的项目变更决定 |
| 正式流程能否推进 | 当前 CLI 状态和精确指令。即使记录写着“已通过”，CLI 显示待审就仍然待审 |

例如，重新分组后模型的性能优势消失了。概览应指向当前结果并说明限制，历史追加带日期的纠正，
保留当初的观察。局部记录说明旧表为何失效、怎样复现新结果。若只改了工作稿的路径，通常只需修正链接。
讨论中放弃一条重要路线，即使没有交付文件也值得记录。单次润色或临时脚本修正通常无需留档。

普通工作与 Run 共用这些用户可编辑的 Markdown 文档。仅主 Agent 在核实实际产物和委派结果后，
于有可复用进展、重要决定、阻塞或交接时更新受影响的部分。重要 Run 的启动、关键阶段与完成也适用。
worker 只交回结果。区分暂定认识与正式承诺，保留已知限制，不复制逐节点日志、聊天或访问凭据。
历史以追加为主，可修正笔误、事实和路径。记录按需建立，组织自由，无须 frontmatter、固定章节或字数。

例如，项目只有概览，尚未记录历史。运行 `researchspec status --json` 时，`data` 中会包含以下字段。

```json
{ "research_context": { "overview": "present", "history": "missing" } }
```

`overview` 和 `history` 分别报告这两个根文件的可用性。`present` 表示元数据
显示文件可用，`missing` 表示缺席，`unavailable` 表示不能安全使用。状态查询不读取正文，也不授予写入权。
写前重新核对文件，保留用户编辑，不跟随符号链接。遇到无关同名文件或无法合并的改动时保留原件，
说明未保存的内容。记录失败不回滚正式操作。

`init`、`update` 和 `pack` 不接管这些文件。局部记录留在 `researchspec/` 外，已有说明可就地复用，
无需迁移。`status` 和 `check` 不扫描或验证局部记录，CLI 不为它们建立任务索引或 selector。

## 3. 一次确认授权一张冻结图

启动根 run 前，Agent 先解释具体收益，例如逐条映射意见、确认策略、改稿后检查遗漏。
入口摘要应覆盖以下内容。

- 选择的 route、entry 和首节点；
- 稳定规格前提、交接角色与实际输入路径；
- 预期边界 outputs；
- graph 中的 formal Gates 和 Decisions；
- 来源政策、风险、预计成本、外部工具与交互强度。

讨论、沉默、模板或旧 Run 的同意都不能代替本次确认。用户明确同意后只启动一次，
后续由主 Agent 串行调用 CLI，每次写入后重读状态。这次确认授权该根 run 冻结图中声明的
节点、重复轮次和绑定 child runs。它不会授权图外工作，也不会替代以下独立确认：

- 每个 formal Gate；
- 每个 graph Decision 和 failed-Gate override；
- 当前 run/node 的异模型复核；
- Plugin 安装、Adapter 访问；
- QMD 渲染时的代码执行。

根 run 的权威文件是：

```text
researchspec/runs/<run-id>/
  run.yaml
  graph.yaml
  handoff.md
  nodes/<node-instance>.yaml
```

`graph.yaml` 是启动时冻结的调度权威。Core 只解释通用节点、依赖、分支、并行/join、Gate、
Decision、轮次和 subgraph binding；任何具体研究流程都由 profile 定义。

## 4. Frontier 决定“现在能做什么”

`status` 和 `instructions` 根据 frozen graph 与 node instances 即时计算 frontier。一个节点只有在
依赖、分支、Gate、Decision、输入和交付条件满足后才会 eligible。

`instructions node:...` 会返回与 standalone 相同的 Procedure 内容和 package hash，但换成 graph
authority、已解析输入、预期输出、handoff 要求和唯一合法的 advance selector。执行节点完成后，Agent 用
`advance node:<run-id>/<node-id>[@round]` 提交声明的输出。CLI 校验 capability、输入、输出与
validator，通过后才更新 node 状态。

Eligible subgraph 节点用 `start node:<parent-run>/<node>[@round]` 创建或取得唯一 child run。
Child 继承根图授权，因此没有第二次 run-level 确认；它有自己的 frozen graph、node files 和
handoff，自己的 Gates、Decisions 与其它独立 consent 仍照常处理。

`academic-pipeline` 同时支持 end-to-end 和 mid-entry。Mid-entry 可从 `research`、`write`、
`review`、`revision`、`re-review`、`format` 或 `final-integrity` 进入；冻结图只投影所选
入口可达的切片。每个新 run 的 revision/re-review 从 round 1 开始，不继承旧 run 的状态或决定。

中途进入时，切片外的上游材料按使用方的角色列入 `handoff_inputs`，计划输出不能代替输入。
从 `review` 或 `revision` 进入时，为后续引文复核提供 `initial_citation_report`。
从 `re-review` 进入时，先用 `manuscript_draft` 复审现有稿件，并在 `planned_outputs` 中
为 `review_synthesis` 安排路径。如果直接结束修订，复核还需
`revision_response` 和 `initial_citation_report`。如果选择继续，下一次修订是第 2 轮，
为修订提供 `manuscript_source` 和 `review_comments_source`，后续复核使用该轮产生的稿件和回复。
从 `final-integrity` 进入时，提供已排版的 `manuscript_draft`。

完整流水线启动时，为写作子图的初审报告 `initial_citation_report`、复核报告
`citation_compliance_report` 和含参考文献的复核稿 `checked_manuscript` 分别安排输出路径。
修订决定选择 `complete` 后，`citation-recheck` 读取末轮稿件、回复及初审报告。
只要任一轮改过引文或参考文献，或无法核实全部轮次，就重新核查。能证明全程未改时，
报告记录依据，原样交付稿件。保留初审报告与纠正记录。

协调 Agent 在排版前比对复核稿和评审接受的版本，包括参考文献。两者一致可直接排版。
如有差异或接受状态不明，展示差异和审阅状态，取得用户一次确认后再排版。
排版只使用复核稿。单独排版可从 `academic-paper` 的 `format` 入口提供稿件。

`deep-research:quick` 仍完成研究问题、方法、文献、质量分级、证据综合和报告六个节点，只是不设置 formal Gate；`deep-research:full` 在研究问题后保留该 Gate。写作图通过 handoff 接收注释书目和综合报告；pipeline 会把 research child 的同名输出显式交给 write child。

## 5. Handoff 连接图与真实文件

论文、报告、review、图表和数据都是 `researchspec/` 外的普通项目文件。ResearchSpec 不复制、
hash-bind 或管理它们的生命周期。每个 run 的 `handoff.md` 只记录边界交换：

- role、type、path 和 purpose；
- input 的 source run 或 output 的 intended consumer；
- 稿件 format；
- Quarto output 的 format ID 与 `renderer: quarto`。

路径必须是项目内的安全相对路径，并位于 `researchspec/` 外。只有真正消费某个 role 的动作才检查
文件是否存在和可读；只读状态检查不会遍历或复制外部内容。

节点 binding 按 role 连接生产者与消费者。Profile 可以用 `from_role` 把上游角色映射为下游角色，
因此路径不是工作流关系的事实源。

例如，数据集可直接交付 `原始数据/观测.csv`，保留只读原表，衍生表另存。接收 LaTeX 工程的
`manuscript_source` 输入可在所属 run 的 `inputs` 中这样表示。

```yaml
- role: manuscript_source
  type: latex
  path: thesis
  format: latex-project
  path_kind: directory
  entry_path: main.tex
  purpose: 复核论文工程
```

保留章节和参考文献的相对引用。若另需独立 PDF，可交付 `outputs/论文.pdf`，无需复制源文件树。
若只核实了源稿，PDF 尚未生成，应明确报告部分交付。节点以实际生产者和轮次区分同名输出，保留
前轮稿与引用复核稿。核对实际路径与计划的偏差，只在边界交换发生变化时修正所属 handoff。
节点仍须按当前指令提交 `advance`，普通材料检查无法代替它。

## 6. Gate、Decision 与重复轮次

Agent 或 validator 可以准备 Gate findings，verdict 必须由人确认。`decide gate:...` 将 attempt
追加到 Gate 所属 node instance。`pass`、`pass_with_conditions` 和 `fail` 都不会顺便完成节点。

Failed-Gate override 需要单独确认、理由和 Decision identity，并保存在同一个 owning node。
Graph Decision 同样逐项确认。选择的可选分支全部完成后，run 才能结束。探索笔记、普通工具调用和
日常文件修改不应伪装成 Decision。

恢复时查看 `status --json` 中当前 run 的 `frontier`、`pending_gates` 和 `pending_decisions`。
控制节点的原始 `state` 可能仍为 `pending`，是否需要确认取决于对应的待办列表。记录 Gate
裁决时，用 `--reason` 说明依据。

`paper-humanizer` 的方案 Gate 通过且选择 `approve` 后，执行 `revision@1`。选择 `defer`
则直接进入退出 Gate，不产生候选稿。每轮新候选稿都要核验，再由人决定是否接受。
新建的 0.3.0 图用 `verification@1`、`verification@2` 等分别记录核验。已启动的 run
沿用冻结图中的 selector，按当前 frontier 操作。

动态 revision template 每轮实例化 revision、re-review 与 round Decision。选择继续会开启下一轮；
选择接受才解锁 format。轮次计数属于 graph runtime，Capability Skills 不能另建计数器。

## 7. 工作源格式与最终交付

首次进入稿件生产前，用户明确工作源格式与最终交付形式。现有工作源格式契约支持 `markdown`、
`qmd`、`latex`、`latex-project`；Word、PDF 等属于最终交付要求，不能与工作源格式混为一谈。
QMD 还需安全的 `final_output_format`。普通任务在已确认材料中保留要求；形成稳定承诺时记录到
`manuscript.yaml.delivery`，后续实质改变已确认稳定交付格式属于 project change。

Markdown 与 QMD 都是 Markdown-compatible 源稿。Review、annotation 和 revision 必须保留 QMD
frontmatter、代码围栏、cell options、引用和交叉引用。

ResearchSpec 的读命令永远不探测 Quarto。宿主 Agent 在写作 intake、QMD 恢复或 format 节点前按
instructions 执行只读 `quarto --version`，再把 probe summary 随当前 start 输入记录。对于要求
Quarto 的 QMD format 节点，`available` 才能推进；未知或不可用只阻塞该节点，不阻塞前面的写作。
默认渲染为 `no-execute`，执行文档代码需另行取得当前 run/node 的 `render_consent`。

## 8. Revision patch 与 annotation

ARSU `revision_patch` schema 是唯一稿件 patch 合同。Helper 只接受显式 base、patch、output 和
可选 report 路径，先完成全部预检，再原子写出结果。Schema 错误、未知 block、stale `old_hash`
或 annotation mapping 缺失时不得产生部分稿件。

Annotation intake 是 `researchspec/` 外的普通工作材料，例如 `work/annotation-intake/`。需要跨
run 使用时，在 handoff 中声明对应路径。

## 9. 异模型复核、Plugin 与 Zotero

同模型或宿主明确继承当前模型的 worker 不新增模型 consent。若有效模型未知、不能确认继承或确属
异模型，派发前 Agent 必须说明实际模型、发送内容类别和成本，并取得只对当前 run/node 有效的确认；
没有确认就留在主 Agent 执行。异模型复核仍只使用宿主原生 subagent。主 Agent 先冻结自己的结构化
判断，只发送最少材料；分歧按证据处理，不能投票或自动覆盖。ResearchSpec 不保存模型 consent，
也不配置或调用模型服务。

Plugin consent 与根 run 确认分开。一次最多建议三个 domain，preview 展示精确 IDs；非交互安装要求
显式 IDs 与 `--yes`。拒绝或失败不能改变 selector、frontier 或原 producer。

在 `init` 中明确选择 Zotero 时，ResearchSpec 从 GitHub 查询最新稳定版适配器。通过 `update` 显式新增 Zotero 时使用 CLI 指定的版本。两种方式都只按需下载当前平台的桥接程序并校验。获取失败时复用已验证的项目资源，若无可用资源则停止并提示重试。`--dry-run`、未明确选择的再次初始化和普通 `update` 不为此联网。
Zotero 的 status/check 只检查静态配置和投影，不执行 runner、不联系 Zotero、不读取 credentials。
只有用户明确授权的 Adapter Skill 才能访问 library 或 Host Bridge，结果返回原 ARSU producer。

## 10. 恢复、检查、打包与结束

普通接续无需 graph。核对概览、局部记录和当前材料，不按修改时间挑选任务。文件改名但能确认身份时，
报告差异、修正相关引用并继续。只有任务、必需输入或下一步仍无法确定时，才针对候选或受影响的材料
问一个具体问题。缺少材料只暂停依赖它的工作。存在相关未完成 run 时，从 `status --json` 和精确的
`run:`、`node:`、`gate:` 或 `decision:` instructions 恢复。已完成的历史 run 不阻止新任务独立开展。

`status` 的未完成 run 摘要与 `instructions run:<id>` 从当前图和记录推导入口、交付目标、可执行
selectors、待确认控制与阻塞材料。摘要辅助定位，不选择任务、不探测外部文件，也不保存额外状态。

运行 selectors 是：

- `profile:<profile-id>`；
- `run:<run-id>`；
- `node:<run-id>/<node-id>[@round]`；
- `gate:<run-id>/<gate-id>[@round]`；
- `decision:<run-id>/<decision-id>[@round]`；
- `change:<change-id>`。
- `procedure:<procedure-id>`（全局发现，workspace 内激活）。

`list` 按类型列出条目，`check specs` 检查稳定规格及其引用。`show` 可查看 Procedure 卡片，也可在工作区外
用 `schema:academic-research` 查看内置集合。`instructions spec:<id>` 在当前工作区提供只读指导。
这两个规格查询入口都不能用于启动或推进任务。

`list` 的 cursor 来自稳定排序后的扫描结果；同一 workspace 未变化时可重复分页。`pack` 可以按
specs、profiles、runs、changes 或单个 owner 生成有界上下文包，不复制 handoff 指向的外部文件。
`doctor` 只读诊断 schema 2 workspace、owner 文件和受管投影，不进行 migration 或语义修复。

没有 `finalize` 命令。所有选中图节点、Gates 和 Decisions 满足后，status 派生
`completion_ready`；完成状态由最后一次合法推进写入。普通命令遇到旧或未知工作区会报告
unsupported 并保持原样。可识别的历史格式按[升级指南](workspace-organization.md)显式转换。

### 项目变更交互示例

**改投期刊。** 用户明确说“以后都改投期刊 B”。主 Agent 先核对已有承诺，记录从 A 改投 B 的决定，
无需再问是否改投。摘要篇幅、引文格式和补充材料要求要查阅作者指南，不能凭期刊名推断。
如果决定只覆盖投稿目标，更新 `manuscript.yaml` 的 `venue` 并验证后即可标记应用、归档。
在概览中列出待办的排版工作，不能声称已改完稿件。如果决定还覆盖具体格式约束，
在所有已批准的规格修改落实之前，变更保持 `accepted`。将这次决定记入历史，保留 `change:<id>` 供日后查询。
如果用户只说“期刊 B 可能更合适”，先在工作材料比较，不生成决定或应用结果。

**因果推断改相关分析。** 主 Agent 先列清受影响的 `project` 方法、`sources` 证据用途、`claims`
强度和限制、`manuscript` 章节与图表、分析、摘要、交付件和活跃 Run，说明哪些失效、哪些需重评或
重新确认、哪些保留。决定前只讨论或提出变更，不擅改承诺。决定覆盖多份规格时作为一次有边界的
变更应用；冻结图不会自动重写，未完成的分析、稿件或运行作为后续工作单独报告。用户要求暂缓时
保持 `deferred` 且可再次找到；拒绝或由新方案取代时，主 Agent 直接归档并保留理由。

## 11. CLI 与验收边界

公开 CLI 固定为十六个顶层命令：

```text
init        update      status      instructions
start       advance     check       list
show        handoff     pack        propose
decide      archive     doctor      plugin
```

完整参数见[生成的 CLI handbook](cli-handbook.md)。命令 wrapper 是宿主适配，不是另一套产品能力。

验收从真实打包产物启动 fresh CLI 进程，并只通过公开 CLI 执行权威 mutation。测试 helper 可以建立
instructions 要求的外部 producer 文件，不能直接写 run、node、Gate、Decision、frozen graph 或
生成 profile。最低覆盖包括 fresh init、根 entry、授权 child、全部 mid-entry、Gate/Decision、
failed-Gate override、动态轮次、安全路径、handoff 漂移、只读命令、owner pack、Plugin/Zotero
边界、按需 Procedure 激活和 Navigate-only Agent 投影。
