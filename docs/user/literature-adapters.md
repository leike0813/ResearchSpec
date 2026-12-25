# 可选文献系统 Adapter

ResearchSpec 将 Zotero 集成作为独立的可选文献系统 Adapter 交付。它不是 Companion、Agent tool adapter 或 domain plugin。当前 catalog 只有 `zotero-library`，`install_policy: optional`；catalog 定义可选项，`config.yaml.literature_adapters.selected` 记录 workspace 的选择。

该 Adapter 面向已安装 Zotero 和 [Zotero-Agents](https://github.com/leike0813/zotero-agents) 插件的用户。ResearchSpec 在选择界面展示这一前提和项目链接，但不探测 Zotero、不安装 XPI，也不通过网络验证 readiness。

## 交付模型

交互式 `researchspec init` 在 Agent tool 选择之后展示可搜索的 Adapter 多选项，默认不选。非交互调用使用 `--literature-adapters zotero-library`，也可使用 `all` 或 `none`。`update` 省略该选项时保留当前选择；显式传值会替换选择。

在新项目或现有项目中，交互确认选中 Zotero，或显式传入 `--literature-adapters zotero-library` 或 `all` 时，`init` 会访问 GitHub。它读取[官方稳定版发布回执](https://github.com/leike0813/zotero-agents/blob/main/releases/host-bridge/stable/latest-complete-release-receipt.json)，按回执中固定的提交获取当前平台的桥接程序。若版本与内置快照相同，直接使用包内的 Skill 和模板。若版本不同，还会下载该版本的发布清单与所需 Skill 文件。获取或校验失败时优先复用已验证的项目资源。首次配置没有可用资源时，命令停止，保留原有配置并提示重试。

在线版本可能尚未经 ResearchSpec 逐版人工审计。ResearchSpec 核对来源、许可、Git 文件树、发布清单、协议、CLI 身份和当前平台二进制的大小与 SHA-256。选择适配器意味着信任上游提供的 Skill 指令和可执行文件。GitHub Releases 中的 XPI 仍由用户另行安装。

通过 `update --literature-adapters zotero-library` 首次添加时，CLI 按内置快照指定的提交下载当前平台的桥接程序。`--dry-run`、非交互式省略选项的再次初始化和普通 `update` 都不会为此联网。与快照不同的在线版本会将当前平台和 Skill 所需资源保存在受管文件 `.zotero-bridge/bundle.zip` 中，方便离线添加 Agent 工具。缓存损坏或换用不兼容的平台时，重新运行 `researchspec init . --literature-adapters zotero-library`。处理本地改动后再刷新。

交付时，ResearchSpec 复制当前平台的 `zotero-bridge-cli` runtime 到项目根 `.zotero-bridge/bin/`，并创建 `.zotero-bridge/profile.template.json`。模板不包含 token、真实 profile、PATH 修改或用户目录写入。Windows 使用 `zotero-bridge.exe` 和项目内 `.cmd` shim；POSIX runtime 使用 `0755`。取消选择时，hash 未变的 manifest-owned 文件会删除；有本地修改的文件保留并产生诊断。

七个 Agent-neutral Skills 会投影到每个已选择的 Agent tool：`zotero-library-agent` 是宽泛路由器；`zotero-library-query`、`zotero-literature-acquisition`、`zotero-literature-analysis`、`zotero-research-synthesis` 与 `zotero-library-curation` 是任务入口；`zotero-bridge-cli` 是精确操作机制。选择 Adapter 但没有 Agent tool 时，共享 runtime 仍会安装，Skill 投影在 manifest 中记录为 `deferred`。默认入口只有 `researchspec-navigate`，Zotero 额外提供这七个 Skill，不新增命令包装器。

安装 ResearchSpec CLI 时，npm 包已包含可离线使用的领域插件、七个 Zotero Skill 和平台校验信息。桥接程序只在明确配置 Zotero 时按需下载。

交付过程不运行上游 installer、runtime、Python helper 或证据工具，不安装 Zotero XPI/backend，也不写用户全局 Zotero 状态。

## 身份与版本

内置快照为 Bundle 0.5.3、CLI 0.5.2，release-set 是 `hbrs-4941ab678f4af83ec61ecda8`，协议是 `host-bridge.v2`，CLI schema 是 `zotero-bridge.cli.v5`。release-set、source commit、tree、build fingerprint、command catalog checksum、binary aggregate、七 Skill 闭包和各平台 SHA-256 共同确定一次可吸纳发布。

Bundle、CLI 和七个 Skill 的版本分别属于各自组件。ResearchSpec 会验证每个版本是否与该组件在 catalog 和 manifest 中声明的身份一致，但从不要求这些组件的 patch 版本相等。现在和后续更新中，跨组件 patch 不一致本身不是 admission、安装、状态或更新阻断条件。

## 状态与检查

`init` 和 `update` 的 `--json` 结果在 `data.zotero_adapter` 中报告来源、版本、发布集合 ID 和提交。来源包括在线下载的 `github`、与上游一致的 `packaged-current`、离线复用的 `retained`、使用内置版本的 `packaged` 和预览时待获取的 `planned`。发生回退时，`fallback_reason` 和 `literature_adapter_fallback` 诊断会给出原因。

`researchspec status --json` 的 `literature_adapters.selected` 列出已选适配器。实际安装记录见 `researchspec/tool-installation-manifest.json` 中的 `literature_adapter_resolutions`。状态和检查命令不访问 GitHub、不探测 Host Bridge，也不执行 runner 或解析其输出契约。

## ARSU 使用边界

需要文献时，当前 ARSU producer 先声明 source policy：`adapter-native` 以当前 library
Query 为先并只为已记录缺口调用 Acquisition；`protocol-multi-source` 服从系统综述协议，
把 Zotero 用于 seeds、去重、full text 与补充覆盖；`external-first` 以当前权威外部来源为先或
并行，并用 Zotero 补充学术上下文；`library-bound` 只接受指定 selection、私有 collection
或离线 library 范围。前三类在 Adapter 不可用时可按政策继续并披露覆盖限制；
`library-bound` 必须暂停。空结果不证明相关文献不存在。

所选 Skill 在调用时才检查 profile、bridge、authentication 与 capability；静态
`connection_state: unchecked` 既不表示成功，也不表示失败。结果通过
`ProviderRetrievalHandoff` 返回原 producer，仍是 working evidence；筛选、去重、验证、覆盖判断
和 stable-spec/handoff 记录由 ARSU producer 负责。

Acquisition 的 item import、collection link 与 attachment import 需要同时绑定当前用户授权的
producer、adapter、library、collection、candidate、effect 与有效期的 `ManagedLibraryAuthorization`。
缺少授权时只能返回 candidate。该授权不扩展到 Curation；metadata、tag、note、merge、delete
或 library-wide maintenance 必须单独路由 `zotero-library-curation` 并取得批准。

Adapter 不能直接修改 ResearchSpec stable specs、run/node state、handoff、Gate、Decision 或
transition。Route confirmation、plugin consent 和 Host Bridge readiness 都不等于
managed-library authorization。

`academic-pipeline/scripts/adapters/zotero.py` 是另一条人工离线路径：它只读取用户提供的 Better BibTeX JSON export，依赖用户自己的 Python 3.11+ 与 PyYAML，不读取实时 Zotero 状态，也不能替代固定 Adapter。

## 许可与来源

生成的 `literature-adapters/zotero/` 来自固定的 `leike0813/zotero-library-agent-bundle` release-set，按源仓库的 AGPL-3.0-only 许可分发。每个生成组件带有 `LICENSE`、`NOTICE.md` 和 `DERIVATION.json`；七份 `runner.json` 和七份 `output.schema.json` 作为不透明运行时元数据按审计字节保留。维护用 checkout 与 audit 不进入发布包。
