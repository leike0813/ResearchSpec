---
sidebar_position: 8
title: Selector 协议
description: 用精确 selector 定位 Procedure、profile、run、node、Gate、Decision 与 change
---

# Selector 协议

在受控 Graph 工作区中，切勿根据目录名或修改时间猜测对象 ID。始终先运行 `researchspec status --json` 获取精确 selector，再通过 `researchspec instructions <selector> --json` 查看动作合同。

## `show` 支持的 Selector

`researchspec show <selector>` 用于查看单个对象的详细元数据：

| Selector | 查看对象 |
| --- | --- |
| `procedure:<procedure-id>` | Procedure 卡片 |
| `profile:<profile-id>` | Graph profile 模板 |
| `run:<run-id>` | 冻结的 Graph run |
| `node:<run-id>/<node-id>[@round]` | Node 实例 |
| `change:<change-id>` | Project change 提案 |

## `instructions` 支持的 Selector

`researchspec instructions <selector>` 返回当前对象的可执行合同：
- `procedure:<procedure-id>`
- `profile:<profile-id>`
- `run:<run-id>`
- `node:<run-id>/<node-id>[@round]`
- `gate:<run-id>/<gate-id>[@round]`
- `decision:<run-id>/<decision-id>[@round]`
- `change:<change-id>`

## 其他命令使用的 Selector

- **`decide`**：接受 `gate:<run>/<gate>[@round]`、`decision:<run>/<decision>[@round]` 与 `change:<change-id>`。
- **`handoff`**：接受 `run:<run-id>`。
- **`check`**：接受 `all`、`specs`、`profiles`、`runs`、`changes`、`handoffs`、`tools`、`plugins`、`literature-adapters` 或 `procedure:<procedure-id>`。
- **`list`**：接受 `procedures`、`tools`、`profiles`、`runs`、`nodes`、`changes` 或 `diagnostics`。
