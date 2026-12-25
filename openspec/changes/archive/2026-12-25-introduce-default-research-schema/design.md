# Design

## Context

`src/cli/handlers/graph-bootstrap.ts` 的 `initialStableSpecs` 和 `src/core/workspace/layout.ts` 重复初始内容。`src/capabilities/registry.ts` 的 `STABLE_SPEC_PATHS` 供图准入及 `src/core/runtime/graph-run.ts` 解析 stable_spec。`graph-workspace-index.ts` 另列必需文件和解析器，变更目标在 graph-context、graph-workspace 和 project-change 中重复。现有 `status` 中的 ID 和数量不能解释这些规格的适用性。

## Goals / Non-Goals

沿用 01 的按需阅读原则。借鉴 OpenSpec 的声明、模板和 instruction，为 Agent 提供低成本用途提示。三层分别承担工作区协议、研究语义与字段校验。

| 层 | 身份 | 负责内容 |
| --- | --- | --- |
| Workspace | schema_version `"2"` | 当前受管布局、发现和写入权限 |
| Research Schema | `academic-research`，内置定义版 1 | 四份规格、路径、提示、模板 |
| Data schema | 现有类型和运行时校验器 | 字段格式、引用、稳定 ID、稿件交付约束 |

研究 Schema 不启动 Graph，不介入 OpenSpec 开发工具的 schema，不替代 packet 版本。首版无配置开关、初始化选择、用户 schema 目录、插件、继承或远程加载。自由 Schema 是后续独立方向，不预建扩展框架或强制完成顺序。

## Decisions

### D1. 一个只读内置定义

建议在 `src/core/contracts/research-schema.ts` 使用项目现有类型化声明方式，将定义随 CLI 打包，避免额外 YAML 文件解析器、可执行模板、脚本路径和安装投影。可读字段示例（展示形式不限制内部实现）。

```yaml
name: academic-research
version: 1
description: 通用学术研究契约
specs:
  - id: claims
    path: claims.yaml
    description: 需要跨研究阶段保持一致的主张及证据限制
    when_to_use: 撰写摘要、比较结论、复核创新点或回应质疑时
    instruction: 核对已确认措辞、强度、适用范围和来源，不从候选提纲推断承诺。
    template: |
      schema_version: "2"
      claims: []
```

`path` 在定义中相对 specs 根，生成工作区相对路径、项目相对路径和 `specs.<id>` 映射时只补对应前缀一次。保持外部目标名和导出映射稳定。描述、适用场景和详细指导均由同一条目提供。模板复用现有 Markdown 内容或从已有空数据结构渲染。不得解析任意声明提供的磁盘路径。通用确认、权限和变更规则由框架提供，避免在四个 instruction 里分别重述。

### D2. 四项指导的内容边界

| id / 文件 | 何时提示读取 | 维护与禁止推断 |
| --- | --- | --- |
| project / project.md | 研究问题、范围、方法立场、贡献、转向 | 只记已确认目标、边界、方法与预期贡献。候选问题在局部记录，当前进度和文件导航在根概览 |
| sources / sources.yaml | 正式采用数据集、方法依据、需要跨阶段追踪的证据 | 记录稳定来源 ID、标识、用途、限制。查到几百篇不意味着全部录入，普通候选留在书目或授权库中 |
| claims / claims.yaml | 结论、摘要、创新点、讨论、回应证据质疑 | 保存已接受主张的措辞、强度、证据 ID、适用范围和限制。证据强度 tentative 与用户是否确认记录是两个问题，探索假设不自动入库 |
| manuscript / manuscript.yaml | 写作、修订、排版、投稿与交付 | 已确认的体裁、标题、语言、读者、期刊、引用及格式、源与交付形式、章节和关联主张。尚未拍板的提纲、目标期刊候选留在工作材料 |

不要求先完成前一项。用户可先选定期刊，sources 与 claims 仍为空。保留 project 的 frontmatter 和自由正文、sources/claims 空数组、manuscript 的空值与空列表以及既有 QMD 渲染格式校验。主张引用已登记来源，章节引用已登记主张，关系只约束实际提供的引用。

### D3. 发现与详细指导

1. 在现有 `show` 加只读 `schema:academic-research`。`data` 返回当前集合的 name、version、description 和四张含 id、path、description、when_to_use 的简卡，指向 `instructions spec:<id>`。Navigate 由公共入口获知内置发现方式，用户无需记名。重复使用同一会话已知的适用提示，不强迫为每句话重取四份指令。
2. 单项 `instructions` 返回当前 schema 身份、单项元数据、明确的项目相对目标、instruction 和空模板。区分“空模板”和“项目实际值”，不能把空模板写回已有文件。按需读取用户文件。对未知 ID、路径注入或其他选择器误用按 CLI 契约报错，遵循工作区发现和结构化输出约定，不激活包或获得任何变更许可。
3. 例如“摘要写得更突出”先查 project 的贡献、claims 的措辞上限和 manuscript 的读者约束。只在证据相关时循 ID 核对 sources。发现超出原承诺的主张转入 04，已有证据不足则标明限制。新研究方向尚不确定时允许继续探索。
4. 保持十六个顶层命令。同步 CLI catalog、分派、帮助、payload 示例、handbook 生成源和 Navigate 引导。只增加有界读取，不把 schema 选择器变成运行时 selector 或 `--input` 执行入口。

### D4. 路径及模板收敛

从四项推导初始化模板、受管路径清单、合法 change target 和 stable_spec 映射。合并重复初值并删去无调用旧模板。不另立持久 registry。核心模块不反向依赖 CLI 或 Capability。数据校验器保持唯一的字段规则来源，已有工作区索引继续负责跨文件引用。图准入与消费查同一映射，缺映射或目标不可用继续阻塞。`project_intent` 等 role 不等于 schema_ref，不能按角色名猜文件，也不能用 `RESEARCH.md` 替代稳定输入。

## Risks / Trade-offs

- [模板漂移] → 从新建项目到检查再到图消费做一次贯通验证，比较解析值和实际角色，不锁定 YAML 空白或说明原文。
- [常驻提示膨胀] → 只给用途和入口，相关时读取单项，正式材料仍由授权路径承载。
- [未来可扩展性] → 保留清晰的集合身份。自定义路径、绑定、迁移与安全模型尚未获批，不能悄然引入。

## Migration Plan

先用现有四个真实文件验证新定义的等价性，再切换消费者及声明式读取。已有项目无需重新初始化，不比较不同协议的版本号。回退到原读取实现仍可使用同一份 schema 2 文件，不触碰用户内容。
