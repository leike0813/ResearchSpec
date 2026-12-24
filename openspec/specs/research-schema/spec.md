# research-schema Specification

## Purpose
让研究 Agent 以低成本发现四份稳定规格，按当前请求读取用途、模板与维护规则，并保持现有文件、结构校验及正式图输入的一致性。

## Requirements

### Requirement: 唯一内置研究规格集合

`academic-research` SHALL 定义 project、sources、claims、manuscript 四项，分别对应 `researchspec/specs/` 下的 `project.md`、`sources.yaml`、`claims.yaml`、`manuscript.yaml`。每项 SHALL 提供稳定身份、相对路径、简述、适用场景、维护指导和初始模板。当前工作区无需选择、配置或迁移，不读取用户提供的 Schema 或执行模板代码。

#### Scenario: 建立与重开项目
- **WHEN** 初始化新项目或读取已有 schema `"2"` 工作区
- **THEN** 使用同一默认集合，保留已有用户内容、格式、稳定 ID 和允许的空值，不增加选择提示或必填配置

#### Scenario: 不按研究阶段排序
- **WHEN** 用户先确定期刊，研究主张仍未知
- **THEN** 可以独立使用稿件规格，无须先填其他三份或启动 Graph，不捏造占位事实

### Requirement: 按需取得语义指导

Navigate SHALL 先比较请求与简短用途，再按需读取相关规格的维护指导和当前材料，区分指导、真实承诺、暂定认识和执行许可。Schema SHALL NOT 改写公共的用户确认、变更、权限及流程规则。

#### Scenario: 修改摘要的创新性表述
- **WHEN** 用户希望突出贡献
- **THEN** 对照项目贡献、主张强度和限制、投稿要求，按相关来源 ID 核对证据，不默认装载全部来源和无关指导

#### Scenario: 处理文献检索结果
- **WHEN** 大量候选文献尚待筛选
- **THEN** 仅正式采用的证据进入 sources，普通书目留在资料区，暂定假设不自动成为已接受主张

### Requirement: 文件角色与校验保持一致

初始化、规格发现、变更目标、工作区检查和 Graph 输入 SHALL 共用稳定身份与路径。研究集合版本 SHALL 与工作区版本和数据字段校验分开。保留 `specs.*` 引用、来源和主张 ID 完整性、章节引用、稿件格式及输入来源约束。

#### Scenario: 引用缺失
- **WHEN** 主张引用不存在的来源或章节引用不存在的主张
- **THEN** 现有结构化诊断继续指出错误，引用检查不会因为模板或指导存在而通过

#### Scenario: 正式图消费项目意图
- **WHEN** 节点要求 stable_spec 且声明 specs.project
- **THEN** 仍解析受管 project.md，未知映射或不可用输入保持阻塞，根目录概览不能替代该输入
