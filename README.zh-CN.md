# ResearchSpec

**让任意 AI Agent 按统一规约、可复用能力与可追溯文件完成科研、论文、审稿、专利与软著工作。**

[English](README.md) · [简体中文](README.zh-CN.md) · [English Docs](https://leike0813.github.io/ResearchSpec/) · [中文文档站](https://leike0813.github.io/ResearchSpec/zh-Hans/) · [用户使用模型](docs/user/usage-model.md) · [CLI 手册](docs/user/cli-handbook.md) · [更新日志](CHANGELOG.md)

> **当前版本（v0.1.4）**：已正式发布至 npm（[`researchspec`](https://www.npmjs.com/package/researchspec)），可直接通过 `npm install --global researchspec` 安装，无需从源码构建。

---

## ResearchSpec 是做什么用的？

平时让 AI 写论文、做文献综述或整理专利材料，往往会遇到三个痛点：
1. **换个工具就失灵**：很多科研 Skills 绑定特定宿主（如仅限 Claude Code 或 Codex），换工具或跨团队无法复用。
2. **上下文塞爆、指令跑偏**：把几十上百个科研指令全部塞进 Agent 上下文，宿主容易选错能力或忽略约束。
3. **关键结论散落在聊天记录里**：研究问题、已接受来源、核心主张、人工审批和修订轮次没有统一文件记录，新开会话很难接着做。

**ResearchSpec 的做法是**：
- 只向你的 AI Agent 安装 **1 个固定入口**（`researchspec-navigate`），不污染宿主 Skill 列表；
- 你的研究需求一进来，由 Navigate 通过内置检索从 **436 个按需 Procedure** 与 **63 个学科/工具插件域** 中匹配最合适的一步，按需加载完整执行规范；
- 论文、报告、审稿意见、交底书等全部写在你自己的普通项目目录里，**不要求每次都跑复杂流程**——日常任务直接交付文件并用任务笔记跨会话延续；只有需要**人工审批（Gate）、分支选择（Decision）、并行汇合或多轮修订**时，才启动可审计的 Graph 工作流。

### 它包含哪些开箱即用的能力？

| 领域 | 覆盖场景 | 核心工作流 / 能力 |
| --- | --- | --- |
| **深度文献调研** | 文献检索、筛选、证据分级、系统综述 PRISMA 报告 | `deep-research`、`sr-screener` |
| **论文撰写与润色** | 从选题/大纲到分章起草、格式排版、默认写作 Guard（去 AI 腔） | `academic-paper`、`paper-humanizer` |
| **同行评议与审稿回复** | 多视角结构化审稿、审稿意见拆解与逐条回复工作板 | `academic-paper-reviewer`、`review-response` |
| **跨阶段科研全流程** | 调研 → 写作 → 审阅 → 修订的跨阶段协同 | `academic-pipeline` |
| **浏览器可视化审阅** | 冻结文稿与图片，支持本机/可信局域网批注、双语对照与审稿追踪 | [交互式论文审阅工作台](docs/user/review-workspace.md) |
| **专利与软著材料** | 专利检索/情报/对比/OA 答复、交底书、CNIPA XML 申报包、软著 R11 | [专利任务](docs/user/patent-workflows.md) · [软著材料](docs/user/software-copyright-materials.md) |
| **63 个学科与工具插件** | 生信、药物、化学、材料、金融、历史、教育等（按 ANZSRC 2020 组织） | `researchspec plugin list --summary` |
| **Zotero 文献库（可选）** | 通过 `zotero-library` Adapter 读写 Zotero 文献（需 Zotero-Agents） | [文献系统适配器](docs/user/literature-adapters.md) |
| **36 个 AI Agent 宿主** | Codex、Claude Code、Cursor、Antigravity、Gemini CLI、OpenCode 等 | [Agent 入口矩阵](docs/user/agent-entry-matrix.md) |

---

## 如何安装

### 环境要求

| 组件 | 要求 | 说明 |
| --- | --- | --- |
| **Node.js** | **22 或 24**（`>=22`） | Node 20 已终止支持 |
| **npm** | 随 Node.js 自带 | 用于全局安装正式发布包 |
| **AI Agent 宿主** | 支持的任意宿主 | 例如 Codex、Claude Code、Cursor、Antigravity、Gemini CLI、OpenCode 等 |

### 方式一：npm 全局安装（推荐）

```bash
npm install --global researchspec
researchspec --version
```

（如使用 `pnpm` 也可运行 `pnpm add --global researchspec`，或用 `npx researchspec` 临时运行。）

### 方式二：从源码安装（仅用于开发或试用未发布分支）

如果你需要本地开发或体验尚未发布到 npm 的源码变更（需额外安装 `pnpm 10.13.1` 与 `git`）：

```bash
git clone https://github.com/leike0813/ResearchSpec.git
cd ResearchSpec
corepack enable
pnpm install --frozen-lockfile
pnpm build
pnpm install:stable
researchspec --version
```

`pnpm install:stable` 会先打包为独立 tarball 再全局安装，后续在源码目录继续执行 `pnpm build` 不会破坏全局 CLI；如需改动即时生效，可用 `npm link` 替代。

---

## 面向 Agent 的安装与配置说明

如果你正在使用支持终端与文件操作的 AI Agent（如 Codex、Claude Code、Cursor、Antigravity、OpenCode 等），**只需把仓库地址（或包名 `researchspec`）和你的目标项目路径发给 Agent**，它就能按下面的标准步骤完成安装与配置。

### 1. 直接复制给用户的提问模板

> 请帮我安装并配置 ResearchSpec：
> - 仓库地址：`https://github.com/leike0813/ResearchSpec.git`
> - 我要使用的 AI 工具：`<例如 codex / claude / cursor / antigravity>`
> - 我要初始化的研究项目目录：`<例如 /path/to/my-research 或当前目录>`
>
> 请先检查 `node -v`（>=22），按该仓库 `README.md` 中的「面向 Agent 的安装与配置说明」安装 `researchspec`，向我确认可选配置后完成工作区初始化与校验。

### 2. Agent 执行步骤（Runbook）

Agent 接到上述请求后，请按以下顺序执行：

1. **检查运行环境**
   - 检查 `node -v`（必须为 Node 22 或 24，且 `>=22`）与 `npm -v`。
   - 检查是否已安装 `researchspec --version`；若未安装或需要升级到最新版本，优先走 npm 安装。
2. **安装或更新 CLI**
   - **默认路径（正式发布包）**：
     ```bash
     npm install --global researchspec
     ```
   - **仅当用户明确要求安装未发布 Git 分支/本地改动，或当前环境无法访问 npm 仅能拉取源码时**，再从源码构建安装（需 `pnpm` 10.13.1）：
     ```bash
     git clone https://github.com/leike0813/ResearchSpec.git
     cd ResearchSpec
     corepack enable
     pnpm install --frozen-lockfile
     pnpm build
     pnpm install:stable
     ```
   - 验证基础命令可用：
     ```bash
     researchspec --version
     researchspec list tools --json
     ```
3. **在初始化前向用户确认可选配置**
   - **目标宿主 (`--tools`)**：确认目标项目使用的工具 ID（常见值如 `codex`、`claude`、`cursor`、`antigravity`、`gemini`、`opencode`、`github-copilot`、`trae`、`kimi`；可用 `researchspec list tools` 查看全部 36 个 ID）。
   - **交付形态 (`--delivery`)**：默认 `skills`，可选 `skills`、`commands`、`both`。
   - **Procedure 检索模式 (`--procedure-search`)**：默认 `offline`（零下载、即时可用）。**未经用户明确同意，不要自动传入 `hybrid`**——`hybrid` 会向用户共享缓存目录下载约 140 MB 多语言模型与独立 CPU runtime。
   - **Zotero 集成 (`--literature-adapters`)**：默认不启用。只有当用户已安装 Zotero 及 [Zotero-Agents](https://github.com/leike0813/zotero-agents) 且明确需要对接文献库时，才加入 `--literature-adapters zotero-library`。
   - **写作 Guard (`--paper-humanizer-guard`)**：默认 `on`，若用户不需要自动注入写作防 AI 腔提示，可设为 `off`。
4. **初始化并校验目标研究工作区**
   - 在用户的目标项目目录运行（以下以 `codex` 为例，按用户确认结果替换参数）：
     ```bash
     mkdir -p /path/to/my-research
     cd /path/to/my-research
     researchspec init . --tools codex --yes
     researchspec check all --strict
     researchspec doctor
     ```
   - 若用户要求离线/非交互启用混合检索，再显式执行 `--procedure-search hybrid`；若需要领域插件（如专利交底/软著 `intellectual-property-materials`），先运行 `researchspec plugin install <domain-id> --dry-run --yes` 预览并征得确认后再安装。
5. **向用户汇报结果**
   - 汇报已安装的 `researchspec` 版本、目标项目路径、生成的入口路径（如 `.agents/skills/researchspec-navigate` 与 `researchspec/`）、校验结果（`check` / `doctor`），并提示用户：**现在可以直接在该项目目录打开 AI Agent，用自然语言描述第一个研究任务**。

---

## 如何使用

### 第一步：初始化你的研究目录

在你的研究项目文件夹里运行初始化命令（交互式会引导你选择工具和可选项；也可直接用参数指定）：

```bash
mkdir my-research && cd my-research
researchspec init . --tools codex
researchspec check all --strict
```

`init` 会完成两件事（**注意：它只准备环境，不会启动任何学术工作**）：
1. 创建 `researchspec/` 工作区（包含 `config.yaml`、四份初始空白规约 `specs/`、预设 `profiles/` 及默认写作 guard）。
2. 把唯一固定入口 `researchspec-navigate` 投影到你选择的宿主目录（例如 Codex 的 `.agents/skills/researchspec-navigate/`，Claude Code 的 `.claude/skills/researchspec-navigate/` 等）。

### 第二步：用自然语言开始工作（两种工作方式）

在初始化好的项目目录打开你的 AI Agent（如 Codex、Claude Code、Cursor 等），**不需要先背 CLI 命令**，直接用自然语言说出你的目标。

#### 方式 A：日常独立模式（Standalone，推荐用于大多数任务）

适合文献调研、写初稿、改稿、同行评议、专利/软著单次制作等**不需要正式审批流程**的任务。Agent 会通过 `researchspec-navigate` 自动匹配并加载能力，把结果直接写入普通项目目录（如 `work/`、`manuscript/`）：

> **试试这样对 Agent 说：**
> - “请帮我梳理生成式 AI 对高校写作教学的影响，先找近年的研究，说明主要发现、证据限制和争议点，再给我一份可继续修改的综述提纲。”
> - “请帮我把 `draft/paper.md` 按目标期刊要求润色并检查论证和引用完整性，润色前先给我看方案。”
> - “请帮我为当前仓库的代码准备中国软件著作权登记 R11 一般交存材料。”

新会话从项目根目录的 `RESEARCH.md` 了解目标、进展和材料位置。需要追溯重要决定或更正时，查阅 `RESEARCH-HISTORY.md`。继续具体工作前，主 Agent 会用实际材料核对就地的 README 或报告。

#### 方式 B：受控流程模式（Graph Run，适合正式科研与多轮迭代）

当任务需要**人工确认里程碑（Gate）**、**分支选择（Decision）**、**并行与汇合**、**多轮审稿修订**或**可审计状态**时，Agent 会先向你展示工作流入口摘要（前置条件、预期产出、需要确认的 Gate、成本估计）。你确认后才启动正式运行：

```text
researchspec status --json                 # 查看当前进度与可用 selector
  -> researchspec instructions <selector>  # 读取当前节点/Gate 的执行合同
  -> start / decide / advance              # 由 CLI 写入状态并推进到下一步
  -> researchspec status --json            # 重新确认最新进度
```

- **正式文件写在哪里**：论文、报告、图谱、专利包等都保存在 `researchspec/` 之外的普通项目路径；`handoff` 只记录它们的角色和相对路径。
- **人机边界**：AI 负责执行研究、写作与检查，但每一个 **Gate 结论**、**分支 Decision**、**根运行启动**、**领域插件安装** 以及 **跨模型评审** 都必须由人明确确认。

### 第三步：按需启用进阶功能

- **领域 Skill 插件（63 个领域 / 436 个 Procedure）**：安装 CLI 时已自带全部离线包，按需激活到当前项目即可：
  ```bash
  researchspec list procedures --query "你的自然语言研究需求"
  researchspec plugin list --summary
  researchspec plugin show intellectual-property-materials
  researchspec plugin install intellectual-property-materials --yes
  ```
- **混合语义检索（中英跨语言发现）**：默认 `offline` 使用分词 + 中英概念词表 + 加权 BM25，零下载即用；如需更高跨语言召回，可显式开启本地 CPU 嵌入检索（首次会向用户 OS 缓存下载约 140 MB 模型与独立 runtime）：
  ```bash
  researchspec update --procedure-search hybrid
  researchspec doctor search-cache
  ```
- **Zotero 文献库集成（可选）**：先安装 Zotero 与 [Zotero-Agents](https://github.com/leike0813/zotero-agents)，再在项目内启用七个专用 Zotero Skill（随时可用 `update --literature-adapters none` 移除）：
  ```bash
  researchspec init . --tools codex --literature-adapters zotero-library
  ```
- **交互式浏览器审阅工作台**：写作与审稿回复流程中，Agent 会主动询问是否打开浏览器批注工作台（`review-workspace.v2` / `revision-master`），支持本机 `127.0.0.1` 或可信局域网访问。详见 [交互式论文审阅工作台](docs/user/review-workspace.md)。
- **默认写作 Guard**：`init` / `update` 默认为经审查宿主启用项目级写作 Guard（`researchspec/hooks/paper-humanizer/`），可通过 `--paper-humanizer-guard off|on` 开关。详见 [写作 Guard 说明](docs/developer/paper-humanizer-hooks.md)。

---

## 常用 CLI 命令速查

ResearchSpec 提供 **16 个顶层命令**（随时运行 `researchspec --help` 或 `researchspec <command> --help` 查看选项与示例，完整参数见 [CLI 手册](docs/user/cli-handbook.md)）：

| 类别 | 命令 | 作用 |
| --- | --- | --- |
| **初始化与更新** | `init`、`update` | 准备工作区与 Agent 入口、更新投影与可选配置 |
| **发现与检查** | `list`、`show`、`check`、`doctor` | 搜索 Procedure、查看支持的 36 个宿主、校验规约与只读诊断 |
| **工作流控制** | `status`、`instructions`、`start`、`advance` | 查看状态、加载当前合同、启动运行与推进节点 |
| **交付与规约演进** | `handoff`、`pack`、`propose`、`decide`、`archive` | 维护交付物映射、导出上下文包、管理规约变更与人工 Gate/Decision |
| **领域插件** | `plugin`（`list`/`show`/`install`/`uninstall`/`update`） | 发现与管理 63 个学科/工具插件域 |

---

## 吸纳的上游开源项目

ResearchSpec 通过可复现的审计与转换器管道（converter pipeline）将多个优秀上游项目整理为 agent-neutral 能力包，并在分发中保留各自出处与许可声明：

- **核心 ARSU 工作流**（[ARS](https://github.com/leike0813/ResearchSpec) / ARSU）：`deep-research`、`academic-paper`、`academic-paper-reviewer`、`academic-pipeline`、`sr-screener`
- **专利与知识产权**（[patent-disclosure-skill](https://github.com/handsomestWei/patent-disclosure-skill)、Chinese Patent Helper、Software Copyright Materials Skill v4.4.0）：专利检索/情报/OA 答复随基础安装提供；交底、申请、CNIPA 申报、案卷、研究转专利及软著 R11 随可选 `intellectual-property-materials` 域提供
- **学科与工具领域插件**：ToolUniverse (v1.6.4, 130 Skills)、Scientific Agent Skills (v2.72.0, 68 Skills)、Education Agent Skills (v3.1.0, 136 Skills)、Materials-Science-Skills-For-LLM (7 Skills)、FinRobot (6 Skills)、HistAgent (3 Skills)
- **Zotero 文献适配器**（可选）：[Zotero-Agents](https://github.com/leike0813/zotero-agents)

---

## 隐私与安全

- ResearchSpec CLI **不集成任何运行时 LLM API，也不发送遥测**；所有研究内容留在本地项目目录内。
- 宿主 AI 工具本身的网络、模型与遥测行为请单独审查。
- `pack` 导出上下文时排除 run 私有工作文件与外部交付物字节；`handoff` 只保存相对路径与角色说明。
- 详见 [SECURITY.md](SECURITY.md)。

## 文档导航

- **在线文档站**：[简体中文版](https://leike0813.github.io/ResearchSpec/zh-Hans/) ｜ [English](https://leike0813.github.io/ResearchSpec/)
- **仓库内文档**：
  - [文档总入口](docs/README.md) · [用户文档目录](docs/user/README.md)
  - [用户使用模型](docs/user/usage-model.md) · [CLI 手册](docs/user/cli-handbook.md)
  - [Procedure 发现与混合检索](docs/user/procedure-discovery.md) · [Agent 入口矩阵](docs/user/agent-entry-matrix.md)
  - [交互式论文审阅工作台](docs/user/review-workspace.md) · [Zotero 文献适配器](docs/user/literature-adapters.md)
  - [专利任务](docs/user/patent-workflows.md) · [软件著作权登记材料](docs/user/software-copyright-materials.md)
  - [开发者文档](docs/developer/README.md) · [领域插件机制](docs/developer/domain-plugins.md) · [维护者文档](docs/maintainer/README.md)

## 许可证与版本历史

ResearchSpec 采用混合许可证模型：

- ResearchSpec 原创框架与 Companion 材料以 **MIT** 许可发布
- 捆绑和生成的 ARSU 衍生材料以 **CC BY-NC 4.0** 许可发布，保留 Cheng-I Wu 的上游署名
- 内置 Zotero 适配器快照以 **AGPL-3.0-only** 许可发布，保留固定来源和衍生记录
- Education Agent Skills 域资产以 **CC BY-SA 4.0** 改编，保留 Gareth Manning 署名及每个 Skill 中的修改声明
- ToolUniverse、Scientific Agent Skills、Materials-Science-Skills-For-LLM、FinRobot、HistAgent 域资产保留每个生成 Skill 目录中 `LICENSE`、`NOTICE` 或 `NOTICE.md` 记录的许可和出处

完整组合包不得被描述为不受限制的商业使用，详见 [LICENSE](LICENSE)、[NOTICE](NOTICE) 与 [LICENSES](LICENSES/)。商业使用需独立权利审查，并可能需要取得上游许可。

版本变更记录见 [CHANGELOG.md](CHANGELOG.md)，发布验证与检查说明见 [发布检查清单](artifacts/release/mvp-release-checklist.md)。
