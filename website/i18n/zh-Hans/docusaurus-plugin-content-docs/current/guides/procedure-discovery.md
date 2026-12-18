---
sidebar_position: 3
title: Procedure 发现与检索
description: 用中文、英文或混合自然语言检索 436 个 Procedure，离线 BM25 vs. 混合语义检索与共享缓存管理
---

# Procedure 发现与检索

ResearchSpec 直接接受原始自然语言请求（支持中文、英文及混合表达），无需事先翻译成英文关键词或记住内部 ID：

```bash
researchspec list procedures --query "整理这一领域的文献，并找出研究空白" --json
researchspec show procedure:<返回的ID> --json
researchspec instructions procedure:<返回的ID> --json
```

`list` 与 `show` 属于只读发现，**无需事先初始化工作区即可执行**；`instructions procedure:<id>` 激活执行契约则需要当前 schema `"2"` 工作区。

## 离线检索 vs. 混合语义检索

| 模式 | 检索原理 | 下载与运行时 |
| --- | --- | --- |
| **`offline`（默认）** | Unicode 分词 + 内置中英概念词表 + 加权 BM25 | 零下载、开箱即用 |
| **`hybrid`（可选）** | 词法 BM25 与本地 CPU 多语言向量模型（`Xenova/multilingual-e5-small`）融合排序 | 约 140 MB 模型 + 独立 CPU runtime，存入用户 OS 共享缓存 |

- 交互式 `researchspec init` 会先说明用途、下载大小和缓存路径，再询问是否开启 `hybrid`。
- 非交互式 `init` 默认保持 `offline`（仅传入 `--yes` 不会授权下载模型）。
- 随时可显式启用或切换：

```bash
researchspec init . --tools codex --procedure-search hybrid
researchspec update --procedure-search hybrid
researchspec update --procedure-search offline
```

准备阶段优先从 Hugging Face 下载，连接或校验失败时会在同一 10 分钟预算内自动切换至 ResearchSpec 托管的 GitHub Release 备用镜像，并按文件大小与 SHA-256 严格校验。日常查询绝不联网；若模型尚未准备或推理超时，会自动回退 `offline` 并返回 `effective_mode: "offline"`。

## 共享缓存管理

模型、runtime 与目录向量保存在用户 OS 缓存目录（可用 `RESEARCHSPEC_SEARCH_CACHE` 覆盖），跨项目共享，绝不写入 `researchspec/`。在任意目录即可查看或清理：

```bash
researchspec doctor search-cache
researchspec doctor search-cache --clear --dry-run
researchspec doctor search-cache --clear --yes
```

## 普通任务的可选材料检查

在普通工作交接或输入不明确时，可按需运行只读材料绑定检查（不会运行包内脚本或修改工作流状态）：

```bash
researchspec instructions procedure:<id> --input materials.yaml --json
researchspec check procedure:<id> --input delivered.yaml --json
```
