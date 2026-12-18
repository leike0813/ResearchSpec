---
sidebar_position: 4
title: 领域插件
description: 发现与安装按 ANZSRC 2020 组织的 63 个学科与工具领域插件
---

# 领域插件

ResearchSpec 内置 **63 个非空领域插件**（来自 213 个 ANZSRC 2020 学科组与 6 个工具领域的目录，空领域对普通发现不可见）。安装 CLI 时已经包含全部离线包；按需安装只是把选定领域投影到当前工作区。

## 核心边界

- **静态经审查内容**：安装插件只写入经审查的静态内容与清单记录；ResearchSpec 从不执行包内 Python/辅助脚本，也不会安装其运行依赖。
- **只做语义辅助**：领域插件（生物信息、药学、化学、材料计算、金融、历史、教育、知识产权材料等）不能修改稳定规约、run/node 状态、Gate 或 Decision。
- **独立授权**：运行时 Navigate 每次最多建议 3 个相关领域，并在预览具体安装清单后单独请求确认，与根 run 启动确认分开。

## 常用命令

```bash
# 浏览可用领域（无需工作区即可执行）
researchspec plugin list --summary

# 仅查看当前工作区已安装的领域
researchspec plugin list --installed

# 查看领域详情、包含的 Skills 与上游出处
researchspec plugin show intellectual-property-materials --summary

# 预览并安装（非交互模式必须提供 --yes）
researchspec plugin install intellectual-property-materials --dry-run --yes
researchspec plugin install intellectual-property-materials --yes

# 更新或卸载
researchspec plugin update
researchspec plugin uninstall intellectual-property-materials
```

安装后即可按需加载其中的 Procedure：

```bash
researchspec instructions procedure:<procedure-id>
```

其中 `intellectual-property-materials` 提供软著 R11 登记材料、专利交底书、专利申请编写、中国专利申报、专利案卷与 `research-to-patent`；专利检索情报与 `patent-informed-paper` 则在基础工作区中默认可用。
