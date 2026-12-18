---
sidebar_position: 7
title: 专利与软著任务
description: 专利检索分析、交底书、中国专利 CNIPA XML 申报包、审查意见答复与软件著作权 R11 登记材料
---

# 专利与软著任务

ResearchSpec 支持完整的专利业务流程以及中国软件著作权登记（软著 R11）一般交存材料制作，成果保存在普通项目目录（如 `work/patents/`、`work/software-copyright/`）。专利流程默认管辖区为中国（可按需求指定其他局别）。

## 默认内置 vs. 可选知识产权域

| 能力 | 可用方式 | 对应 Profile / Procedure |
| --- | --- | --- |
| 专利检索、阅读、权利要求对照表、交互地图、政策简报 | **默认内置** | `patent-intelligence` |
| 专利情报辅助学术论文 | **默认内置** | `patent-informed-paper` |
| 审查意见（OA）答复撰写与核查 | **默认内置** | `patent-oa` |
| 论文与专利技术异同对比 | **默认内置** | `procedure:analysis-paper-patent-comparison` |
| 专利发明挖掘与交底书制作 | **插件（`intellectual-property-materials`）** | `patent-disclosure` |
| 专利申请文件撰写与核查 | **插件（`intellectual-property-materials`）** | `patent-application` |
| 中国专利申报材料（DOCX + CNIPA XML ZIP + 请求书） | **插件（`intellectual-property-materials`）** | `procedure:generation-chinese-patent-filing` |
| 单案交底与申请协同（Docket）及研究转专利 | **插件（`intellectual-property-materials`）** | `patent-docket`、`research-to-patent` |
| 中国软件著作权 R11 一般交存材料 | **插件（`intellectual-property-materials`）** | `procedure:plugin-software-copyright-materials` |

## 安装「知识产权材料」插件域

```bash
researchspec plugin show intellectual-property-materials
researchspec plugin install intellectual-property-materials --dry-run --yes
researchspec plugin install intellectual-property-materials --yes
```

## 工作边界与安全说明

- **自然语言直达**：直接告诉 Agent 你的任务即可（例如“从这份技术报告挖掘发明点并起草中国发明专利交底书”或“为本软件准备中国软件著作权 R11 一般交存材料”）。
- **本机格式转换工具**：Markdown/文本草稿原生可用；导出 DOCX、CNIPA XML ZIP、公式渲染或 PDF 需使用你本机已配置的 Python 3.12、Word 或渲染工具，ResearchSpec 不会自动安装依赖。
- **网页填报与法律边界**：官方站点核稿/填报必须针对具体站点和案件单独取得你的同意；登录认证、声明、签章、缴费和正式提交始终由申请人本人操作。AI 生成草稿不构成法律意见或授权结论。
