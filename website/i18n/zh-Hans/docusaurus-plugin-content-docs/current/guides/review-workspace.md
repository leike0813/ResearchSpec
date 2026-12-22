---
sidebar_position: 6
title: 交互式审阅工作台
description: 冻结文稿并在本地浏览器中可视化批注初稿、润色方案或审稿回复工作板
---

# 交互式审阅工作台

在交付初稿、润色方案或修订稿供你审阅前，或在实质性改稿首次需要你判断时，`researchspec-navigate` 会主动提供**浏览器批注**与对话审阅两个选项。浏览器工作台始终是可选辅助手段，不是流程前提。

ResearchSpec 提供两套独立工作台：

| 工作台 | 协议契约 | 适用场景 |
| --- | --- | --- |
| **通用论文审阅工作台**（`review-workspace/index.html`） | `review-workspace.v2` | 普通写稿/改稿批注（`annotation-intake`）、`paper-humanizer` 润色方案审核、候选稿左右对比与双语对照审阅 |
| **Revision Master 工作台**（`review-workspace/revision-master.html`） | `revision-master-review-workspace.v1` | `review-response` 四阶段语义审阅：`coverage`、`board`、`strategy` 与 `round` |

## 核心安全与冻结机制

1. **快照冻结**：准备阶段将入口稿件及解析到的本地图片、LaTeX 子文件复制到 `researchspec/` 外的普通工作目录并计算 SHA-256 清单。此后即使原稿变动，批注依然锁定在这份冻结快照上。
2. **支持格式**：Markdown、纯文本、Quarto（QMD）、HTML、DOCX、单文件/多文件 LaTeX（调用本机 Pandoc）以及 PDF（调用本机 Poppler `pdftotext` / `pdftoppm`，不做 OCR）。缺图或无法解析的公式会在启动前提前报告。
3. 首次审阅时选择**仅本机（`127.0.0.1`）**或**可信局域网**。换稿前请先提交或下载原稿批注，草稿按版本隔离。换稿或重启后刷新原链接即可。局域网 HTTP 未加密，网络内持链接者可以查看后续版本并提交反馈。审阅结束时撤销链接。更换访问范围或绑定地址时，撤销原链接并重新确认。
4. **结果仅作建议，不直接改稿**：浏览器草稿按工作区快照隔离保存在 `localStorage` 中；点击提交后写入任务目录的 `result.json` 与 `results/<submission-id>.json`，离线 HTML 也可独立使用。真正应用修改、`decide` 或 `advance` 仍需回到 Agent 与 CLI 完成。

通用工作台自动嵌入稿件引用的本地图片。可拖动高亮两端或在单个区块内重新选字。打开大图即可用点、矩形框、箭头和画笔批注。编辑中的内容会自动保存在当前浏览器。只有显式提交才会通知等待中的 Agent，自动唤醒取决于宿主支持。
