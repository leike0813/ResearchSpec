# 用户文档

第一次接触 ResearchSpec，建议按以下顺序阅读：

## 1. 核心使用方式

- [用户使用模型](usage-model.md)：从研究目标出发，理解何时直接交付（Standalone）、何时启动流程控制（Graph），以及人机确认边界
- [CLI 手册](cli-handbook.md)：从 typed catalog 生成的 16 个顶层命令完整参数、输入格式、JSON 信封与使用示例

## 2. 能力发现与环境配置

- [Procedure 发现](procedure-discovery.md)：自然语言检索、离线 BM25 vs. 可选本地多语言语义检索（hybrid）、共享缓存与回退
- [Agent 项目入口矩阵](agent-entry-matrix.md)：36 个受支持 AI Agent 宿主的规则文件位置、交付形式与诊断限制
- [Zotero 文献系统 Adapter](literature-adapters.md)：可选的七个 Zotero 文献库 Skill 接入与安全边界

## 3. 专题工作流与工作台

- [交互式论文审阅工作台](review-workspace.md)：通用 `review-workspace.v2` 与 `revision-master` 审阅工作台的使用方式、冻结机制与导出回流
- [专利任务](patent-workflows.md)：专利检索、分析、交底、中国专利申请（CNIPA XML ZIP）、审查意见答复与研究转专利
- [软件著作权登记材料](software-copyright-materials.md)：中国软件著作权 R11 一般交存材料的本地制作、复核与填报

> 遇到具体工作区时，始终以 `researchspec status --json` 与 `researchspec instructions <selector> --json` 返回的实时动作合同为准。
