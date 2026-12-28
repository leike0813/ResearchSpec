# ResearchSpec 架构

ResearchSpec 是 ARSU 面向的 Agent-neutral、spec-driven 文件框架。它把“研究事实”“可执行能力图”
和“一次运行的状态”分开保存，让任何宿主 Agent 都能通过同一组文件合同工作。

## 研究规格与工作区

工作区协议 `schema_version: "2"` 决定受管布局、发现与写入边界。内置研究集合
`academic-research` 的定义版本为 1，独立于工作区协议和 Procedure 激活包版本。
`src/core/contracts/research-schema.ts` 集中声明四项用途、文件名、空模板和维护指导。
同一文件名派生工作区内的 `specs/` 路径和项目内的 `researchspec/specs/` 路径。
图通过 manifest 的 `schema_ref` 解析 `specs.<id>`，不能从角色名猜测路径。

`stable-specs.ts` 和 `graph-workspace.ts` 保留数据校验职责，工作区索引核对跨文件引用。
发现集合和读取指导只返回内置数据，不读取外部定义，不产生正式动作或修改许可。

## 系统边界

```text
用户与宿主 Agent
  ├─ 通过 Navigate 检索 Procedure 卡片
  ├─ 按需读取一个 activation packet
  ├─ 调用宿主原生能力或显式 Adapter Skills
  └─ 取得人的确认
             │
             ▼
ResearchSpec CLI ──写──> stable specs / changes / frozen runs / node instances / handoffs
             │
             └─引用──> researchspec/ 外的论文、报告、评审、图表和数据
```

ResearchSpec 不调用模型 API，不管理数据库，不执行 vendor 脚本，也不接管 Zotero 或交付物。可选
Procedure 语义发现使用用户缓存中的独立本地 CPU embedding runtime，只处理公开目录和当前查询，
不参与学术内容生成或工作流状态判断。显式初始化确认或 hybrid 选项拥有下载权限；查询只读并有界，
静态诊断只读缓存元数据，失效时回退内置中英 BM25。项目配置仅保存模式，向量是可重建缓存。
首次推理的子进程并行加载本地分词器与模型，分词线程传回张量数据、类型和维度，
主线程执行推理、掩码均值池化和归一化。首次单条查询沿用锁定的 XLM-R 分词器做规范化和预分词，
只为字符可能匹配的词条构建前缀树。
词表下标、分数和特殊词保持不变。含特殊标记的查询及目录建索引使用完整词表。

正常查询在检查资源和读取当前索引后才尝试复用。仅在私有的 `XDG_RUNTIME_DIR` 或 macOS 私有
`TMPDIR` 中使用 Unix socket。运行时和模型目录身份区分资源代次。首条请求通过管道进入，
后续每个连接仅传一条有界文本，复用编码器和完整分词器。进程只处理一个在途请求，
空闲 60 秒关闭监听并退出。连接受限、端点不安全或忙时，在剩余预算内独立推理。
查询总时限十秒。索引准备及自检始终使用独立子进程。
`doctor search-cache` 在工作区外也可查看共享资源；显式确认的 `--clear` 是缓存维护操作，
只删除识别出的受管条目，不写项目配置。准备与清理共享进程锁，查询和检查始终只读。
Git 可以管理外部文件版本；ResearchSpec 只保存边界角色与安全相对路径。

## 每个概念只有一个 owner

| 概念 | Owner |
| --- | --- |
| 研究问题与长期边界 | `specs/project.md` |
| 来源身份与限制 | `specs/sources.yaml` |
| 接受的 claims | `specs/claims.yaml` |
| 稿件结构与交付意图 | `specs/manuscript.yaml` |
| capability graph 模板 | `profiles/*.yaml` |
| run 身份与生命周期 | `runs/<run>/run.yaml` |
| 一次运行的冻结调度图 | `runs/<run>/graph.yaml` |
| node 状态、Gate attempts、overrides、Decisions | `runs/<run>/nodes/*.yaml` |
| 跨节点和跨 run 的输入输出 | `runs/<run>/handoff.md` |
| 高影响 proposed/current 分离 | `changes/<change-id>/` |
| 当前研究全貌、材料入口与未决项 | 项目根 `RESEARCH.md`（用户所有） |
| 有长期价值的研究事件与依据（按需） | 项目根 `RESEARCH-HISTORY.md`（用户所有） |
| 可复用分析细节与局部交接 | 就地 README、已有报告或等效工作记录（用户所有） |

Status、history、parent/child summary、frontier 和 completion readiness 都是扫描 owner 文件得到的
read model，不持久化全局索引或 children list。

研究上下文是用户在 `researchspec/` 外维护的普通材料。概览链接当前依据，历史按研究价值追加，
局部交接可以复用已有报告。它们按需存在，不进入安装 manifest、投影、pack 或正式状态。
主 Agent 验证产物后仅更新受影响的部分。写前重读并合并用户改动，遇到未决冲突保留原件。

首次记录有依据的承诺或维护原意时，主 Agent 可直接编辑稳定规格并验证。改变已有承诺的含义须走
project change。候选问题和草稿提纲留在工作材料中。
恢复时核对实际输入与成果，按需追溯当时的证据和 `change:<id>`。正式动作以当前 CLI 状态和精确指令为准。

## Graph 是自由组合层

Profile 定义 entry、route binding、节点、依赖、parallel/join、Gates、Decisions、动态轮次和
subgraph bindings。Core 只提供图语义，不内置 deep-research 或 academic-pipeline 的固定阶段。

启动根 run 时，CLI 校验 `entry_id`、`entry_node_id`，并在 entry 声明 `route_ref` 时校验其
route binding，然后将 profile 冻结为 `graph.yaml`。Mid-entry run 只执行从所选入口可达的图切片。Child-profile 节点把父节点输出按 role
映射进 child handoff；`from_role` 解决上下游角色名不同的问题。Typed parent binding 是唯一亲子
关系事实。

动态 revision template 按 round 投影重复节点和决定。下一轮是否存在由上一轮 Decision 决定，不由
Skill 文本或另一个状态文件控制。

## 合同层次

合同从稳定到具体依次为：

1. Zod DTO 与 schema：字段、枚举、安全路径和状态机约束；
2. Project profile 与 registry：当前可分发的能力图；
3. Frozen graph：一次 run 的调度合同；
4. Node instance 与 handoff：当前执行事实和文件交换；
5. CLI read models：面向 Agent 的即时 instructions、status 与 context pack。

所有控制写入先读取 owner 的当前字节并验证预期状态，再通过临时 sibling 与原子 rename 提交。
静态 Agent 投影由 ownership manifest 与 hash 保护。系统没有跨 owner 的隐藏事务日志，也不会从
对话内容猜测语义修复。

## 模块方向

```text
typed contracts
  -> workspace discovery / validation
  -> graph runtime + project changes + handoff
  -> CLI handlers and read models
  -> Agent delivery adapters

现有 ARSU / Companion / capability / extension registries
  -> runtime-derived Procedure catalog
  -> standalone 或 graph activation packet

authored profile sources -> projected profiles -> workspace runs
```

Converter 的 TypeScript profile source 是 authored SSOT；仓库中的 profile YAML、registry 和 Agent
表面是确定性投影。Vendor converter 只生成自己的 bundle，中央 assembler 拥有跨 vendor registry。

构建、测试和发现评测通过 `scripts/compile-registry-yaml.mjs` 预解析登记的能力清单和图配置。
生成模块只包含可无损往返 JSON 的 YAML 解析值。每次加载仍读取当前文件，按实际内容摘要取出
独立的解析值，再验证 schema、资源和依赖。文件变动或仅运行 `tsc` 缺少生成模块时直接解析 YAML。
Procedure 目录、工作区资格和分页身份始终在运行时计算。

核心能力、图配置和插件扩展注册表分别按批读取独立条目。每个条目按顺序检查自身资源，
批内结果和诊断按登记顺序汇总。需要完整注册表的跨条目引用和子图检查在汇总后执行。

## Agent 与扩展边界

宿主只常驻 Navigate。核对项目概览、正式状态与相关材料后，按交付范围路由。完整流程先看
匹配的 profile，说明代价并等用户确认。普通工作先读紧凑卡片，选定后才加载完整 Procedure。Propose、Verify、
Decide 与 ARSU/core/plugin 程序都走同一按需入口。Standalone Procedure 只返回普通项目文件；graph
Procedure 读取 stable specs 与 handoff inputs，并仅通过激活包给出的 CLI selector 更新 owner。
已核实原生规则的宿主可接收项目级研究入口约定：专用文件由安装 manifest 整文件管理，共享文件
只由固定标记区域与该区域的哈希管理。约定是 Navigate 的非入口上下文，不新增 Skill、Command、
Procedure 或 worker；静态安装状态不等于真实宿主会主动调用。
Navigate 主 Agent 从根 `RESEARCH.md` 恢复研究上下文，按需读取根 `RESEARCH-HISTORY.md`、
就地工作记录和实际材料。普通接续无需登记任务、启动图或使用固定笔记目录。
若有相关未完成 run，应按 `status --json` 和精确的节点指令恢复。

Domain Plugin 与 Zotero Adapter 只能返回有界辅助材料。它们不能修改 stable specs、run/node、
handoff、Gate、Decision 或 transition。异模型复核也由宿主 Agent 执行，ResearchSpec 不保存模型
配置或授权。

## 失败与演进

运行时只读取 schema `"2"` workspace。普通命令遇到旧或未知格式时保持字节不变。
只有 `update --migrate-workspace` 可以识别已知历史布局，确认后备份并转换。历史状态不参与新图执行。
标有 `coordinator_only: true` 的核心能力只能由主 Agent 独立执行，图校验拒绝将其绑定到节点。
新增能力应先确定 DTO、owner 和图接口，再
扩展实现，避免重新产生双重事实源。

更具体的运行协议和工作流见[运行时文档](runtime/README.md)，产品层面的行为以
[用户使用模型](../user/usage-model.md)为准。
