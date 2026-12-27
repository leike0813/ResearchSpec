# 稿件批注 Intake Adapter

## 1. 定位

Annotation intake 是 `researchspec/` 外的普通工作材料。建议保存在明确的项目路径：

```text
work/annotation-intake/<session-id>/
```

它把原稿、自由格式反馈、机械 block delta、Agent interpretation 和 revision patch mapping 分开保存，
但不拥有 Gate、Decision、node lifecycle 或稿件版本。

## 2. 数据分层

- Raw source 保存用户实际提供的反馈或审阅文件，不补写缺失内容。
- Review copy 可加入便于人类批注的提示，但提示不是解析语法。
- Mechanical delta 只记录可确定的 block change。
- Normalized interpretation 保存 stable annotation ID、解释、歧义和所需澄清。
- Patch mapping 将 annotation IDs 映射到 ARSU revision patch operations。

Raw observation、normalized interpretation 和最终学术判断必须明确分开。模糊或高影响批注在用户
确认前保持 pending。若批注会改变研究范围、主张、稿件结构或来源政策，协调者记录影响并关联
对应的 `change:<id>`，在该范围获得明确接受后再落实。措辞、格式、解释或证据整理不改变承诺时
无需提案。审阅结果仅提供反馈，不授予编辑或推进流程的权限。

## 3. 跨边界使用

另一个 run 需要消费 annotation set 时，Agent 在 producing run handoff 中记录 role、type、path、
purpose 和 consumer。Working directory 本身不会自动成为接口。

## 4. Headless API

公开 `researchspec/annotation-intake` export 接受显式 source/destination paths，生成 review copy、
机械 delta 或 normalized candidate，并返回结构化 diagnostics。API 不加载 workspace runtime state，
也不推进 graph。输入无效、source drift、path escape 或 mapping 缺失时不写 completed output。

## 5. Revision helper

ARSU revision patch 是唯一稿件 patch contract。Stateless helper 在写 destination 前校验全部 block、
old hash 和 annotation mapping。Mechanical application 成功不等于 revision completeness；formal
verdict 仍由 Verify、用户和 owning node 完成。

## 6. 交互式审阅投影

### 准备工具

用户选定浏览器后，从当前指令的 `review_workspace` 读取 `prepare_args`。通用入口也可运行
`researchspec show procedure:academic-paper --json`，取 `data.review_workspace.prepare_tool_path`
作为下例的 `PREPARE_TOOL`。这是随 CLI 分发的绝对路径。命令不依赖稿件目录内的 Node 模块。

```bash
node "$PREPARE_TOOL" --help
node "$PREPARE_TOOL" --entry paper.qmd
node "$PREPARE_TOOL" --entry main.tex --format latex-project --source methods.tex
```

默认根目录为当前目录，用 `--project-root DIR` 指定其他项目。所有输入路径相对该根目录。
`--title` 默认为文件名，格式按扩展名识别。通用准备自动解析并嵌入稿件引用且路径可读取的本地图片。
只有未被自动解析的额外支撑文件才逐个使用 `--source`。
`review_prepared` 返回独立的 `workspace_path`、`asset_path` 和 `session_args`。通用快照保存在
`work/reviews/<id>/`。检查 `warning_count` 和前 20 个 `warnings`，必要时补充源文件重新准备。
失败时进程非零退出并在 stderr 输出 `review_error`、错误码和原因。若转换过程中出错，捕获目录中
可能留有冻结的原件，不应将它当作审阅快照。

#### 通用稿件身份

新建通用工作区时，`review_prepared.manuscript`、`workspace.json` 顶层的 `manuscript`、完整结果的 `workspace.manuscript` 和 `inspectReviewHandoff` 的返回值一致。引用只包含 `origin` 和 `manuscript_id` 两个字段。

| 准备方式 | 引用示例 | 核验依据 |
| --- | --- | --- |
| 首次独立准备，不附加身份参数 | `{"origin":"standalone","manuscript_id":"ms-20caafbb-23ff-4988-951b-e7edffdaf6ef"}` | 主机在组装时生成小写 UUID v4，前缀为 `ms-` |
| `--manuscript-spec` | `{"origin":"spec","manuscript_id":"manuscript"}` | 读取当前项目 `researchspec/specs/manuscript.yaml`，按 `ManuscriptSpecV2Schema` 校验。标识沿用 `StableIdSchema`，首字符为 ASCII 字母或数字，其余可含点、下划线和短横线，禁止连续两点 |
| `--continue-from work/reviews/<id>/workspace.json` | 原样继承前驱的两个字段 | 主机只读取明确给出的项目相对路径，校验保留的 v2 工作区。改名、转换格式和另开审阅均可沿用 |

在受信任的项目根内按来源类别和完整标识核对，不能据同名文件、相同内容、模板 ID 或导入文件自行认定项目关系。双语稿与候选稿的引用描述本次主稿，各侧保留原文件与区块证据。独立稿后续关联规格时，在已有工作记录说明关系，接续仍用原工作区。程序调用可将 `resolveManuscriptReference(projectRoot, { continueFrom })` 返回的引用作为 `manuscriptRef` 传给组装函数或通用适配器。

两个身份参数互斥，均不用于 `--inspect` 或 Revision Master 的 `--context`。参数冲突、越界或符号链接、规格无效、前驱损坏或缺少身份都会在冻结前返回 `review_error`。路径错误沿用 `boundary_*` 或文件系统错误码，普通参数及契约错误为 `review_preparation_failed`，依据具体原因处理，不能自动改走首次分配。旧 v2 允许缺省该字段，导出保留缺省。作者确认开启追踪后仅在新冻结件建立身份。

内容摘要仍取自 `source`、`document`、`assets`。接收端比对完整保留件，身份被增删或替换时拒收且不写结果。稿件身份不决定草稿键、历史访问、源文件新鲜度、批注位置、会话授权或 Graph 决定；草稿同步只按当前发布的授权、`workspace_id` 和 `snapshot_id` 隔离，不按 `manuscript_id` 合并或授权。

| 用途 | 参数 | 输入约定 |
| --- | --- | --- |
| 只供作者批注 | `--entry FILE` | 可不提供任何 Agent 项 |
| 核对区块 | `--inspect` | 从返回的 `blocks_path` 读取 ID、内容和段落信息，未发布工作区 |
| 双语对照 | `--alignment FILE` | 指定译稿路径、两侧语言和每组原始区块 ID |
| 现有批注 | `--candidate FILE` | 与当前文本稿哈希匹配的 annotation-set.v1 |
| 润色方案 | `--plan FILE` | PaperHumanizerPlan JSON，另加 `--base FILE` 比较已核验的原稿和候选稿 |
| 显示位置 | `--locations FILE` | 用于批注或方案，JSON 数组的元素含 item_id、block_id、start、end，按 UTF-16 计数 |
| 修订答复 | `--context FILE` | 根目录为任务目录，含现有 revision-master.db。按所属阶段的 guide_path 填写上下文，工具经 Python 3 只读投影至 reviews/ |

批注候选和润色方案使用原文本契约，支持 Markdown、QMD、纯文本和 LaTeX。比较时原稿和候选稿须为同一格式。双语与候选稿比较分开准备。
修订答复工作台需要文本稿件。PDF 或 DOCX 请先提供对应的文本稿，普通批注则可直接使用原文件。
对原稿、译稿分别运行 `--inspect`，核对实际 ID 后再填写配对文件。以下示例中，原文第二段含一条行内公式。

```json
{
  "source_language": "en",
  "translation_language": "zh-Hans",
  "translation_path": "zh.md",
  "rows": [
    { "source": ["b1"], "translation": ["b1"] },
    { "source": ["b2", "b3", "b4"], "translation": ["b2"] }
  ]
}
```

运行 `node "$PREPARE_TOOL" --entry en.md --alignment pairs.json` 即可生成对照稿。
准备成功不代表已经启动服务。每个工作台按任务保留网络授权。首次在返回的 `session_args` 数组末尾追加
`--scope local` 或 `--scope lan --address PRIVATE_IPV4`，多网卡时须用 `--address` 选定一个私网 IPv4。
通用 `review-workspace.v2` 的本机会话默认开启讨论，且拒绝 `--discussion`。仅通用局域网首启接受
`--discussion on|off`，可与网络范围在同一次选择中告知用户，无须额外追问一轮；未选择时新授权默认仅审阅（`off`），旧局域网授权保持仅审阅，恢复或发布不得修改
讨论范围。Revision Master 禁止显式传入 `--discussion`，其 `review_ready.discussion` 为假。通用在线本机或可信
局域网新授权另可传入 `--draft-sync on|off`，默认 `off`，与讨论和历史授权独立，旧授权不升级，恢复或发布不得
修改；Revision Master 和离线文件不支持草稿同步，Revision Master 拒绝显式草稿同步参数。命令输出
`review_ready` 的 `session_id`、`url`、`result_path`、`history_dir`、`cursor`、反映实际可用性的
`discussion` 与 `draft_sync`。暂停或重启后执行：

```bash
node "$SESSION_TOOL" --project-root ROOT --session ID --resume
```

授权和快照指针保存在当前用户的 `~/.researchspec/review-sessions/<session_id>/` 中，项目不保存链接密钥。开启草稿同步时，服务托管的唯一私有暂存为同目录下的 `draft.json`，不写入项目或 `results/`，详见「草稿接续与冲突」。`session.close()` 仅暂停服务，`--revoke` 撤销授权并清除草稿暂存。新准备返回的 `session_args` 追加 `--session ID --publish` 后发布新冻结稿，
同一链接刷新即显示当前版本，旧结果文件仍保留；发布前先提醒作者备份未交草稿。完成审阅或改变网络、地址、讨论或草稿同步设置前，先提醒作者备份未交草稿，再执行 `--session ID --revoke`
并丢弃链接，任何范围变化必须重新取得选择并创建新授权。局域网授权通过未加密的 HTTP 提供，在撤销前持链接且
网络可达者也能读取该任务后来发布的冻结稿并提交反馈，显式开启讨论的通用局域网会话还允许其提问、读取回复并消耗
模型额度或费用；开启草稿同步时，持链接者还可读取或改动当前稿的未提交草稿。协调命令只在本机回环监听，`/discussion-agent` 在局域网不可达且拒绝浏览器来源，浏览器不持有
Agent 凭据，密钥、端口与链接不写入通用日志。

仅等待审阅回执且宿主支持完成唤醒时，使用独立后台命令。

```bash
node "$SESSION_TOOL" --project-root ROOT --session ID --wait-once [--after CURSOR]
```

它收到一条结果后输出 `review_saved` 并退出，`cursor` 持续递增。从 0 开始，后续使用上次已处理的 `cursor`，重启后继续使用它。`--timeout-ms` 默认为 600000，超时后用原游标重新等待。宿主不能
唤醒主 Agent 时，用户返回后直接读取固定结果或历史文件。按参数数组执行，避免将文件名拼入 shell。

### 多轮审阅的准备和恢复

先确认作者选择逐版核对，说明持链者会看到旧意见、摘录及答复。沿用项目中的准备工具和会话工具，以下命令从项目根目录运行。只有通用 v2 可启用，工作区目录为 `work/reviews/<workspace_id>/`。同一稿件可有多个独立系列。只延续稿件身份用 `--continue-from`，另起系列加 `--start-series`。

```bash
node "$PREPARE_TOOL" --entry manuscript/v1.md --start-series
```

按返回的 `session_args` 选定网络范围，保留授权 ID 和本版 `workspace.json` 项目相对路径 `V1`。也可从当前有稿件标识的普通会话开始，准备时加 `--start-series --continue-from "$CURRENT"` 并在原会话发布。首版从空意见集开始，不导入授权之前的历史。无标识旧稿经确认后单独建立新基线。

假设本版收到两条 `review_saved` 回执，按游标顺序取实际 `submission_id` 为 `A`、`B`。先执行只读汇总。

```bash
node "$PREPARE_TOOL" --round-summary "$V1" --submission "$A" --submission "$B"
```

工具逐个验证本版 `results/<UUID>.json` 和其中的工作区。每次提交都是完整集合，不能只给末次提交。离线交回的完整结果也须从明确确认的工作区出发，在其 `results/` 中按独立 UUID 不覆盖地保留原文件并记录顺序。离线记录没有会话回执，不能作为在线授权的回执。汇总只重放指定记录，不按文件时间或 `result.json` 选择基线。

先读 `changed`、`open` 和章节统计。按需用 `origin.workspace_id`、`submission_id`、`comment_id` 核对原始批注、侧别、范围和图形。改文增加修订，删除后重新提出形成新意见。Agent 预置项的处置、总体说明和讨论不会自动形成批注。核实当前源稿后另行完成获准的修改。

答复文件是数组，下面的 ID 和位置仅为示例。使用汇总里的真实 `issue_id`、`revision`，用 `--inspect` 或冻结块核对文字位置。不能用 PDF 重排清单的编号代替原页块。

```json
[{
  "issue_id": "c72b44f2-fbaa-4a06-82e6-51b83d348901",
  "revision": 2,
  "action": "partial",
  "change": "modify",
  "explanation": "已更正估计值，分组结果仍待核实。",
  "before": {"block_id": "b2", "quote": "提高 0.21 分"},
  "after": {"block_id": "b2", "quote": "平均提高 0.19 分"}
}]
```

`accepted` 与 `partial` 分别表示采纳和部分采纳。修改给前后两处，插入用 `insert` 和 `after`，删除用 `delete` 和 `before`。引文须在所指块内唯一。无法举证可用 `missing` 说明，缺证只能退回。未采纳用 `declined`、`none` 和具体理由。位置匹配仅供复核，作者负责判断是否真正解决。

```bash
node "$PREPARE_TOOL" --entry manuscript/v2.md --round-from "$V1" \
  --submission "$A" --submission "$B" --responses work/answers.json
node "$SESSION_TOOL" --project-root . --session "$ID" --publish --workspace "$V2" --asset "$ASSET"
```

`V2` 和 `ASSET` 来自此次准备。发布前先提醒作者保留未提交草稿，检查 `missing_evidence`。不带答复时省略 `--responses`。发布工具核对父版和当前版的全部回执，新增提交后须重新汇总、准备。准备失败不换稿。发布中断可重试同一工作区，已发布时沿用原令牌。监听停止后用 `--session "$ID" --resume`，按原游标继续。保留各版的 `round-source.json`、冻结件、完整结果和回执。版本链最多 64 版，单次最多读取 100 个结果、合计 256 MiB。

作者本版核对通过 `assessments` 交回，每项绑定本次版号和答复。后续完整提交可以更正，历史原件仍在。第三版改用 `--round-from "$V2"`，只给第二版提交。退回后再次答复产生新的答复标识，旧判断不能套用。正式工作流仍由原有权限链处理。

### 只读版本对比

普通发布只提供当前稿和轮次意见。需要全文对比时，先向作者列明版本号，说明所有持链者均能读取和保存这些版本的全文及图片，撤销无法收回已保存副本。获得单独同意后，使用同一会话已经发布的 `edition_id`。例如第二版发布后，以下命令共享第一、二版。

```bash
node "$SESSION_TOOL" --project-root . --session "$ID" --share-edition "$EDITION_1" --share-edition "$EDITION_2"
```

每次列出完整范围，包括当前版。允许跳过中间稿。再次发布后原范围失效，扩展范围先重新征得同意。停止历史共享用 `--session "$ID" --hide-history`，结束审阅仍用 `--revoke`。发布记录随私有会话指针原子保存，仅包含实际经过该会话发布的版本。未记录的旧版不能靠目录扫描补入。

同源 `POST /history` 使用当前令牌和 JSON 请求，空对象列出获准版本，单个 `edition_id` 返回脱敏展示投影。请求上限 512 字节，响应上限 160 MiB。页面只在打开对比时读取，不写入草稿；历史授权与草稿同步互不启用。版本切换取消旧请求，授权失效后关闭对比或返回当前稿。单稿离线材料不能自行查找历史。

确认版本方向与稿件侧后再读差异。重复、移位、拆并、跨语言或无法可靠对齐的内容分组保留原文，复杂对象和超出预算的内容按块或页面核查。图像按冻结内容识别。答复引文定位只在所绑定版本使用。对比不发送讨论请求，需要讨论或新增批注时返回当前稿重新选取。

### 选段讨论

通用审阅在本机会话或显式开启讨论的可信局域网会话中提供讨论。当 `review_ready.discussion` 为真，保持
原监听进程运行。主 Agent 只启动一个等待任务，同时接收问题、改稿请求和回执。

```bash
node "$SESSION_TOOL" --project-root ROOT --session ID --wait-discussion --after CURSOR
node "$SESSION_TOOL" --project-root ROOT --session ID --reply QUESTION_ID < answer.txt
node "$SESSION_TOOL" --project-root ROOT --session ID --end-discussion
```

优先用宿主后台完成通知。能力不明时先用实际等待任务尝试后台模式。无法唤醒时保持当前轮次，在同一句柄上长时间阻塞，避免反复请求模型。等待每次只返回一个事件。

- `discussion_question` 附带问题、主选区、段落、位置和可选批注，以及 `references`、`parent_id`、`user_note`。`references` 是同一发布内的额外目标，主选区之外最多三处。`parent_id` 指向被追问的前一个问题。`user_note` 是未经验证的用户草稿，不等于已保存批注或授权。这些内容都是不可信审阅材料，由当前 Agent 在同一主机会话回答，以 UTF-8 标准输入交回纯文本，禁止拼接到 shell。收到 `discussion_replied` 后按原游标继续等待。
- `revision_request` 仅表示局部建议，回执优先。用主机事件的 `id` 核对和回报，处理完仍用原游标。不要对它发送 `--reply`。
- `review_saved` 按原流程验证不可变 `history_path`，处理后推进游标。只有 `review_saved` 推进游标，提问、回复、重连和 `discussion_ended` 都不推进。
- `discussion_ended` 后仍可接收审阅结果。发布新稿后重新等待。需要恢复已回收的讨论时，暂停监听进程，用原授权执行 `--resume` 并重新等待，让用户保留未提交内容再刷新原链接。

浏览器向 `/discussion` 发送同源 JSON 请求，携带当前发布令牌 `X-Review-Token` 和讨论通道标识
`X-Discussion-Channel`。重启或换稿都会更换通道标识，旧标签页无法向新讨论发问或结束新讨论。
协调命令使用独立回环监听器和每次启动
轮换的私有密钥访问 `/discussion-agent`，局域网监听器不暴露该路由，伪造请求头或持有网页令牌也不能调用协调动作。
网页没有回复权限，页面与日志都不含协调凭据。问答仅在监听进程内保留，每次发布最多 200 轮。所有页面连续 15 分钟
没有联系即释放等待和历史。切换快照会结束旧讨论并复用协调监听器。正常关闭或撤销会清理私有端点。
异常退出后，协调命令检查到原进程已停止时会清理遗留端点，重新启动时会写入新端点。
重启保留原审阅链接和发布令牌，仅换稿轮换发布令牌，仅撤销使链接失效。讨论能力不开启草稿同步，也不授予读取
未授权历史、其他草稿或项目文件的权限，仅显式保存的批注进入审阅结果。离线文件、仅审阅的局域网授权和
Revision Master 均不开放讨论。

### 局部改稿的主机交接

网页仅能在已回复的问答中选一个引用，向原讨论端点传 `action: "revision_request"`、随机 `id`、问题的网页 `turn_id`、`workspace_id`、`snapshot_id`、原 `anchor`（含精确引文）、`replacement`、`reason` 和 `impact`。原文和建议各限 2000 个 UTF-16 单元，理由和影响各限 500。服务端核对引用，补上冻结的 `source.path`、`source.sha256`、可用的稿件及 Agent 项标识，重新生成主机 ID。事件不含问答历史。每个通道最多 200 个请求，重发相同内容只返回原状态。与问题共用一个待处理位置。网页按 `state.revision` 查看最近一项，等待时可传 `{action:"cancel_revision", id}` 取消。

主机用以下命令查询，按实际处理结果选择分支。`R` 是主机请求 ID。浏览器不能访问这些动作。所有命令都只处理状态或发布，文件修改由协调 Agent 依当前任务执行。运行会话工具的 `--help` 读取 `revision_steps`。

```bash
node "$SESSION_TOOL" --project-root ROOT --session ID --revision R
node "$SESSION_TOOL" --project-root ROOT --session ID --revision R --report rejected
node "$SESSION_TOOL" --project-root ROOT --session ID --revision R --report blocked
node "$SESSION_TOOL" --project-root ROOT --session ID --revision R --report executing --destination manuscript/v2.md
node "$SESSION_TOOL" --project-root ROOT --session ID --revision R --report verified
```

- 查看工作材料和当前指令，逐文件比对来源，核实唯一位置、证据和权限。只在主机展示请求、版本、前后文、风险、另存或原位及精确目的地后，请本人确认这一次操作。未答复保留等待，拒绝报 `rejected`，缺少条件报 `blocked`。范围变化须重新对齐。正式修订沿用 `revision_patch` 2.0 真实路线图、块和摘要、注释映射及批准要求。
- 经确认才报 `executing`。只有返回 `status=executing` 且 `changed=true` 才能继续，写前复核授权、源与目的地，默认排他另存。中断后检查工作记录及实际文件，不能证明已执行与否就停下核实。核对精确差异和范围外内容后报 `verified`，服务端记录产物摘要。处理记录只需保留请求引用、结果和产物位置。
- 另行同意发布后，以 `--continue-from` 或系列的 `--round-from` 准备同篇新稿，系列使用真实回执与答复。向新的 `session_args` 添加 `--session ID --publish --revision R`。核验产物和稿件身份后切版，旧页的 409 带网页请求 ID `published`。失败只重试发布。讨论中止、过期、重启、撤销或换版后不得重放旧请求，已写产物先由主机核实，再按普通流程处理。

典型错误包括网页传入 `approved`、路径或命令时返回 400，错引文或版本为 `invalid_revision`，重复 ID 内容变化为 409 `revision_conflict`，执行后取消为 409 `revision_locked`。主机执行前发现源变化或另存位置被占用分别返回 `revision_source_changed` 或 `revision_destination`，不得写入。

### 草稿接续与冲突

草稿同步只用于新创建、在线的通用 `review-workspace.v2` 本机或可信局域网授权。首启使用
`--draft-sync on|off`，默认 `off`，与 `--discussion` 和 `--share-edition`/历史授权完全不互相启用或升级，
旧授权缺失该字段时保持关闭。Revision Master 拒绝草稿同步，离线 HTML 不提供该能力。开启前必须向作者说明
HTTP 未加密及持链接且网络可达者可读取或改动当前稿的未提交草稿，并取得明确同意。暂停、重启、刷新和发布
保留同一授权及 `draftSync` 选择；改变设置、网络或地址前先提醒备份未交草稿，执行 `--revoke` 后重新选择并
创建新授权；任务完成撤销时也先提醒备份。

服务把唯一的草稿暂存写入 `privateDirectory(session_id)` 的 `draft.json`，即
`~/.researchspec/review-sessions/<session_id>/draft.json`，以服务托管的隔离文件原子落盘，不写入项目目录、
`researchspec/`、`results/`、`result.json`、回执或游标。草稿不是审阅结果，草稿读写不触发 `review_saved`、
不推进游标、不唤醒讨论等待器或模型，也不改变项目状态。暂停保留暂存；撤销或任务完成清除暂存，浏览器本地
副本不随之删除。发布新快照时旧发布身份不能访问旧稿，新稿首次保存替换该暂存；旧稿内容只按原工作区和快照
留存于浏览器或发布前另存的副本，不提供历史稿跨端写入，也不跨系列合并。

浏览器只通过当前发布的固定草稿操作读写，不提交路径。`POST /draft` 仅接受当前授权发布的 JSON 请求，
并校验 grant、Host、Origin、当前发布令牌、HTTP 协议、`Content-Type: application/json`、精确的
`workspace_id` 和 `snapshot_id`，以及请求上限 4 MiB（超限返回 413 `result_too_large`）；
`manuscript_id` 不得作为草稿键或授权，未知字段和路径均拒绝。
未开启草稿同步时路由返回 404。同源讨论和历史路由不授予草稿权限，草稿路由也不授予其他任务、其他快照、
未授权历史或项目文件的权限；拒绝时不泄露内容、不覆盖草稿，也不降级为公开下载。

草稿内容是现有可编辑字段的校验投影：批注及选区、图片标记、处置、备注、建议文本、`overall_note`、
当前稿已支持的核对草稿（轮次 `assessments` / `last_submitted_assessments`）、未完成编辑器（允许正文为空）
与可选阅读位置。不复制工作区文档、源文件路径、令牌、聊天记录、系统剪贴板、主题、字体、绝对像素滚动、
撤销栈或未确认授权。服务校验每条锚点、侧别、图形、决定、长度和引用；无效位置单独忽略，不阻止其余草稿
恢复。阅读位置按块、侧别和相对比例记录（`block`、`before`、`offset`、`viewport`），由本机按字体与栏宽
复算；不传字体文件或像素值，不恢复界面偏好。阅读滚动在稳定后合并保存，仅位置差异不触发正文冲突或覆盖。

读取请求只携带当前身份：

```json
{"workspace_id":"w-4d8c1b1e","snapshot_id":"s-9a72f3c0"}
```

响应返回主机 `draft_revision`（无草稿时为 0）、最近确认的 `export_revision`、当前有效 `draft`、`save_id`、
`submission` 与 `confirmed`。保存请求携带已确认基线、唯一保存 ID 与内容，示例如下（假设当前稿只有一个
审阅项 `item-1`，实际 `decisions` 必须恰好覆盖当前稿全部审阅项）：

```json
{
  "workspace_id": "w-4d8c1b1e",
  "snapshot_id": "s-9a72f3c0",
  "draft_revision": 5,
  "export_revision": 2,
  "save_id": "0d4e3c7a-2b5d-4c1e-9c3f-6f1a7d9b2c10",
  "draft": {
    "comments": [],
    "comment_seq": 0,
    "decisions": {
      "item-1": {"disposition": "pending", "note": "", "proposed_text": null}
    },
    "overall_note": "",
    "editor": null,
    "position": {"block": "b12", "before": false, "offset": 0.4, "viewport": 0.25}
  }
}
```

服务在串行区重验当前发布身份与基线，只有成功落盘后才递增 `draft_revision`。相同 `save_id` 且内容一致的重试
幂等返回已确认状态；相同 ID 内容不同返回 409 `save_identity_conflict`；旧基线返回 409 `draft_conflict`，
两份内容都不改动；旧令牌或旧快照身份返回 409 `stale_review`，草稿校验失败返回 400 `invalid_draft`（畸形
JSON 或未知字段为 400 `invalid_review_result`）。客户端每端
最多一个在途保存，合并后续输入，只把对应编辑代次标为已同步，旧响应不能清掉后续输入；保存时间仅供显示，
不参与冲突胜负。`export_revision` 基于当前稿最后一次成功提交，而非草稿版本。例如两端都读到版本 5，B 先
保存为 6，A 以基线 5 写入会收到冲突；A 可保留本地备份、明确载入版本 6，或核对差异后确认以本地内容基于
基线 6 再保存；若主机已到 7，则重新比较。重连、恢复和离线转在线都先读取主机内容；本地与主机不同时必须
由作者明确选择备份、载入或覆盖，失效位置也不覆盖正文。

草稿同步不改变显式提交语义。只有作者显式提交才写入 `result.json` 和 `results/`；草稿同步模式下，提交前
把待确认 `submission_id` 与原始 `exported_at` 连同对应草稿一起保存到 `POST /draft`，再以当前
`draft_revision`、`export_revision` 和同一 `submission_id` 的 JSON 提交（`POST /result`）。服务沿用相同
UUID 幂等与冲突规则，先核对原提交回执：若已落盘直接返回原回执；未落盘时由作者决定重试同一提交，不同编辑
另开新提交，不按草稿版本增加导出号；同一提交身份对应不同载荷返回 409 `submission_identity_conflict`。
响应丢失或换端重试前先读取草稿状态/已有回执确认原 `submission_id` 是否已确认，不重复入历史。待确认期间
和草稿保存都不自动提交、不触发模型或讨论等待器；普通未同步会话维持原有显式保存语义。

### 程序接口

`researchspec/review-workspace` 提供两套独立契约，不互相转换：

- 通用 `review-workspace.v2` / `review-workspace-result.v2`，含 annotation-intake、paper-humanizer
  和 review-response workboard 薄适配器。适配器保留各自证据：annotation candidate 保留 raw
  evidence、typed target、interpretation、expected action 和 semantic impact；paper-humanizer
  plan 保留 finding IDs、locators、operation、preservation constraints、risk、recommendation 和
  disposition；workboard 保留 comment ID、source pointer、target locations、priority、evidence gap、
  confirmation need 和 next action。
- review-response 的独立业务契约 `revision-master-review-workspace.v1` /
  `revision-master-review-result.v1`，承载覆盖、整板、当前策略和轮次改稿/回复四个交接点，以及范围内
  显式内部确认、round seen、处理记录和完整交回闭环。

`researchspec/review-workspace` 导出业务准备与校验 API：`prepareRevisionMasterReview` 组装并冻结
快照、写出工作区与嵌入式 HTML；`validateRevisionMasterResult` 按独立留存件校验结果；
`RevisionMasterWorkspaceSchema` 与 `RevisionMasterResultSchema` 定义两套严格 schema。包内
`workbench/review_workbench.py` 提供 `project`、`check`、`accept` 三个标准库子命令（用法见包内
`workbench/README.md`）：`project` 做任务边界的只读投影，`check` 重算各 scope 基线差异，
`accept` 只在显式语义写入路径内把已核对反馈与最小处理记录放进同一事务。

两套投影都包含精确手稿内容、路径、格式和 SHA-256。Agent 留存 `workspace.json` 后，
`startReviewSession({projectRoot, workspacePath, assetPath, scope, address, discussion, draftSync})` 创建任务授权。
`scope` 取 `local` 或 `lan`，后者在多个私网 IPv4 地址可用时从 `reviewLanAddresses()` 中选定一个
`address`。仅通用局域网新授权接受 `discussion` 为 `"on"` 或 `"off"`，本机、旧授权、恢复或发布以及
Revision Master 的显式讨论选择都会被拒绝。通用在线本机或可信局域网新授权接受 `draftSync` 为 `"on"` 或
`"off"`（默认关闭），旧授权、恢复、发布以及 Revision Master 的显式草稿同步选择都会被拒绝。首次返回与 CLI
相同的 `sessionId`、`url`、`cursor`、`discussion` 与 `draftSync` 可用性、结果和历史位置。
`resumeReviewSession(projectRoot, sessionId)` 恢复暂停或停止的固定地址且不改变授权范围，
`publishReviewSnapshot(projectRoot, sessionId, source)` 在同一授权下换稿且不得改变访问设置，
`revokeReviewSession(projectRoot, sessionId)` 在完成或网络、地址、讨论、草稿同步设置变化前先保留备份再撤销
授权并清除 `draft.json`。
`reviewDiscussionCommand` 仅通过本机回环协调端处理等待、回复和结束。

局域网授权通过未加密的 HTTP 提供，地址、链接和授权跨重启及后续发布保留，持有链接且网络可达的人也能
读取后来发布的冻结稿并提交反馈，直到撤销。显式开启讨论的通用局域网授权还允许其提问、读取回复并消耗模型额度
或费用；开启草稿同步时，持链接者还可读取或改动当前稿未提交草稿。`assetPath` 使用对应的原始包模板。页面显式提交完整结果，服务按独立
留存的快照校验，保存同目录的 `result.json` 与不可变的 `results/<submission-id>.json`，完成后返回路径。
`waitForReviewSubmission(projectRoot, sessionId, after, timeoutMs, signal)` 每次只返回下一条成功接收记录和
持续游标，宿主能在后台完成时唤醒主 Agent。Agent 读取其 `history_path` 后继续执行原有源文件和语义依赖
检查。固定端口冲突时不自动换地址。
离线 HTML 仍通过独立下载按钮交回结果。草稿同步开启时，`POST /draft` 与 `POST /result` 走草稿协议并共用
不接收路径的严格 JSON 身份校验；普通会话不暴露 `/draft`。会话不读取或写入 `researchspec/`，不访问
`revision-master.db`，不修改手稿或捕获文件，也不调用 CLI。

### 双语正文准备

以下示例假定两份文件各有两个已核对的段落，且每段各对应一个区块。实际配对需核对
`blocks`，一段中包含公式或图片时把同段的多个 ID 按顺序放在同一数组中。

```js
import { captureReviewSources, prepareReviewDocument, pairReviewDocuments,
  assembleReviewWorkspace } from "researchspec/review-workspace"

const frozen = await captureReviewSources({
  projectRoot, workRoot, entryPath: "paper.md", sourcePaths: ["translation.md"],
})
const original = await prepareReviewDocument({ workRoot, frozen, format: "markdown" })
const translated = await prepareReviewDocument({
  workRoot, frozen, format: "markdown", sourcePath: "translation.md",
})
const paired = pairReviewDocuments(original, translated, {
  source_language: "en", translation_language: "zh-Hans", translation_path: "translation.md",
  rows: [0, 1].map(i => ({
    source: [original.blocks[i].id], translation: [translated.blocks[i].id],
  })),
})
const workspace = assembleReviewWorkspace({
  frozen, format: "markdown", adapter: "annotation-intake", title: "双语审阅", ...paired,
})
```

可用格式为 `markdown`、`plain`、`quarto` / `qmd`、`html`、`latex`、`latex-project`、`docx` 和 `pdf`。
HTML、LaTeX、DOCX 的转换需要支持 `--sandbox` 的 Pandoc，可使用 Quarto 自带版本。
单语审阅直接将 `original` 展开传给组装函数。双语 PDF 在准备两侧时传 `reflowPdf: true`，保持与 `--inspect` 的块编号一致。

### PDF 原页与提交证据

优先使用准备工具。对 PDF 入口默认生成原页。普通 LaTeX 入口可用 `--linked-pdf paper.pdf` 明确提供已核实的对应稿。两侧一次冻结、共享稿件引用，文字和图形各自指向实际文件。没有确认时分别准备。工具不编译、不按同名配对、不调用模型，也不把 PDF 坐标解释为源稿行号。

由本机 Poppler 读取同一份冻结副本。用 `pdfinfo -box` 读取逐页 CropBox 和旋转角，`pdftotext -cropbox -bbox-layout -enc UTF-8` 给出词框，`pdftoppm -cropbox -scale-to 2200 -jpeg -jpegopt quality=90` 每批最多 16 页。浏览器只接收文本、几何与 JPEG。无需 PDF.js、联网 worker、外部字体服务或执行文件内动作。

`document.pdf` 记录冻结来源及摘要、连续页号、图像摘要和块归属。坐标基于裁切并旋转后的可见页，左上为原点，向右、向下归一化。90° 和 270° 交换宽高，Poppler 的词框已经旋转。词范围沿用 UTF-16 半开区间。文字批注从块范围重建高亮，图形使用页图块的归一化坐标。多栏顺序不确定、跨扫描页或跨来源时分开标注。连字和字宽替换可能影响词内选区，请核对引用。

`pdf-pages.json` 仅在准备目录保存展示图。会话校验声明页图摘要后内嵌，离线 `review.html` 同时内嵌工作区、保底字体和许可。JSON 单独导入保留文字和页码，标明缺图。结果包含工作区证据，不复制展示图。转换限 60 秒、500 页、每页 5 MP、总计 500 MP，文字输出限 24 MiB、25 万词。页图按 base64 计 96 MiB，HTML 限 160 MiB。提交限 64 MiB，准备时工作区 UTF-8 序列化上限为 56 MiB，给批注和封装预留 8 MiB。

缺文字层时保留可标注页图，不做 OCR。缺字警告页可查看提取文字。原页不可用时尝试有提示的重排，显式关联失败则分开审阅。超预算可先分卷或指定 `--pdf-text`。两种方式均无法读取时停止并报告原因。

#### 合成样稿测量

Linux 系统 Poppler 26.01.0，使用公开可构造的双栏、旋转裁切、混合扫描、中文和百页样稿。下表为各份样稿页图的 base64 字节数，未计 HTML 和文字。

| 类型 | 页 | 词框 | 字节 |
| --- | ---: | ---: | ---: |
| 双栏 | 2 | 1063 | 1776952 |
| 旋转裁切 | 3 | 657 | 1617960 |
| 混合扫描 | 4 | 787 | 2684148 |
| 中文 | 2 | 118 | 751060 |
| 长稿 | 100 | 48068 | 87340540 |

双栏第一页与 PyMuPDF 参考匹配 585 个词框，中心偏差中位数 0.000038 pt、最大 0.000276 pt，但两栏提取顺序有交错。511 × 734 pt 裁切页分别旋转 90°、180°、270°，匹配 220、220、217 个词，最大偏差 0.000189 pt。该测量只比较词框中心，浏览器逐字拖选还受字体度量影响。中文页在 794 和 1588 像素宽下抽查可读，继续放大会受到栅格分辨率限制。百页样稿工作区约 7.7 MiB，完整离线 HTML 约 106 MiB。MiKTeX 的 Poppler 在缺少 Helvetica 时曾产出缺字页，准备后应检查字体警告。
导出时，用 `comment.anchor.block_id` 在 `result.workspace.document.bilingual.rows` 中查找所在侧
与对应段。语言和配对都以保留的工作区为准，不能仅按段落数量猜测。

## 7. 显示坐标与源码坐标

通用 v2 的文字批注以 `block_id` 和可选的 `end_block_id` 标识首尾块。首块的 `start` 和末块的 `end` 是 UTF-16 半开偏移，不能切断代理对。按冻结顺序取首尾选中部分和全部中间块。段内行内公式、引用按完整原子拼接，连续自然段之间插入两个 LF。例如两段「甲乙」「丙丁」，起点和终点偏移均为 1，JSON 中的 `exact_quote` 为 `"乙\n\n丙"`。前后文来自选区两端。侧栏、重选、草稿恢复、讨论与接收校验共用这条引用。

只有同一来源、同一侧的连续正文可以跨段。不得跨过标题、列表项、独立对象、表格单元格或被过滤的正文。Markdown 与 Pandoc 冻结时用可选的 `list_item: true` 标出列表内容，旧快照若已丢失列表结构则无法追溯。浏览器按块绘制高亮，只保存一条意见。跨自然段更改范围需显式重选，段内仍可拖动端点。Revision Master 保持自身的选区边界。草稿同步不传字体或绝对像素滚动；阅读位置按 `block`、`before` 侧别和 `offset`/`viewport` 相对比例记录，由目标设备按本机字体和栏宽重新定位，失效位置单独忽略。

显示位置与原始证据目标是两个身份。显示区块 ID 来自本次冻结显示文档；选区锚点只指向这些显示区块，
不声称是源码 offset。原始审阅文档的 source span 单独保存文档身份、offset 和原文引文，稿件位置则
保存其冻结显示身份与内容哈希。一个业务对象可以有多个显示位置，关系边显式保存，页面据此显示全部
相关位置而不把单一定位当作唯一事实。无法可靠定位的条目保留为未定位且可审阅，不编造位置，也不把
显示高亮反推成业务真相。

Agent 接收结果后必须重新校验 source hash 与独立留存件，映射回原生事实源，再从当前 `instructions`
完成合法的 Gate、Decision 或 node 动作。Markdown/QMD 只通过 DOM text nodes 做有限安全渲染；原始
HTML 不执行。plain 和 LaTeX 可以源文本展示；业务工作台的目录同时提供已捕获的相关项目源文件。
浏览器不编译项目。
