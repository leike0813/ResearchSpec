---
sidebar_position: 5
title: 文献适配器
description: 通过 Zotero-Agents 接入可选的七 Skill Zotero 文献库能力
---

# 文献适配器

ResearchSpec 提供可选的 **`zotero-library` Adapter**，通过七个职责明确的 Skill 让 AI Agent 读写你的 Zotero 文献库。使用前需先在本机安装 Zotero 与 [Zotero-Agents 插件](https://github.com/leike0813/zotero-agents)。

## 包含的七个 Skill

| Skill | 职责 |
| --- | --- |
| `zotero-library-agent` | 路由并协调有界文献库研究任务 |
| `zotero-library-query` | 检索当前文献库内容并给出有来源依据的回答 |
| `zotero-literature-acquisition` | 发现、评估并导入新文献 |
| `zotero-literature-analysis` | 基于溯源证据深度分析文献 |
| `zotero-research-synthesis` | 将文献综合整理为研究背景 |
| `zotero-library-curation` | 规划并执行经批准的文献库整理 |
| `zotero-bridge-cli` | Zotero 底层桥接操作与命令发现 |

## 启用与移除

交互式 `researchspec init` 会在选择宿主工具后询问是否启用（默认不选）。非交互配置方式如下：

```bash
# 初始化或后续开启
researchspec init . --tools codex --literature-adapters zotero-library
researchspec update --literature-adapters zotero-library

# 移除未修改的托管适配器文件
researchspec update --literature-adapters none

# 静态检查安装健康度
researchspec check literature-adapters
```

在非 `--dry-run` 的 `init` 中显式启用时，ResearchSpec 会检查 GitHub 获取最新兼容稳定版 Zotero-Agents，并在查询或校验失败时自动回退内置快照；`update` 则离线复用保留的包。

## 权限与许可边界

- Zotero 保持文献数据的唯一权威；ResearchSpec 保持工作流状态的唯一权威。
- 运行时与配置位于 `.zotero-bridge/`；`status` 与 `check` 均为静态只读，从不启动 Zotero 或安装插件。
- 内置 Zotero Adapter 快照以 **AGPL-3.0-only** 许可分发。
