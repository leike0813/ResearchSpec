---
sidebar_position: 8
title: Selector Protocol
description: Address procedures, profiles, runs, nodes, Gates, Decisions, and changes with stable selectors
---

# Selector Protocol

In a governed Graph workspace, never guess item IDs from directory names or timestamps. Run `researchspec status --json` to retrieve exact selectors, then inspect or act with `researchspec instructions <selector> --json`.

## `show` Selectors

`researchspec show <selector>` inspects metadata for one exact item:

| Selector | Inspects |
| --- | --- |
| `procedure:<procedure-id>` | One Procedure card |
| `profile:<profile-id>` | One graph profile |
| `run:<run-id>` | One frozen graph run |
| `node:<run-id>/<node-id>[@round]` | One node instance |
| `change:<change-id>` | One project change |

## `instructions` Selectors

`researchspec instructions <selector>` returns the executable action contract for:
- `procedure:<procedure-id>`
- `profile:<profile-id>`
- `run:<run-id>`
- `node:<run-id>/<node-id>[@round]`
- `gate:<run-id>/<gate-id>[@round]`
- `decision:<run-id>/<decision-id>[@round]`
- `change:<change-id>`

## Other Command Selectors

- **`decide`**: accepts `gate:<run>/<gate>[@round]`, `decision:<run>/<decision>[@round]`, and `change:<change-id>`.
- **`handoff`**: accepts `run:<run-id>`.
- **`check`**: accepts `all`, `specs`, `profiles`, `runs`, `changes`, `handoffs`, `tools`, `plugins`, `literature-adapters`, or `procedure:<procedure-id>`.
- **`list`**: accepts `procedures`, `tools`, `profiles`, `runs`, `nodes`, `changes`, or `diagnostics`.
