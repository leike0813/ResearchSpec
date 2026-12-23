# Own Vendor Anchor Analysis — paper-humanizer @ snapshot-94bf438

- generated: 2026-12-23T02:48:10.985Z
- upstream: snapshot-94bf438 @ 94bf4381eda4718de35f87ca8725cef16be3db63
- maintenance skill SHA-256: `08ff9d88ad989502c4b405729a90189ca66cd1b58bb02d6cef212156d1d211cf`

## Upstream Inventory

- total files: 11
- tree SHA-256: `517484de0c1421e897802f49fd7c26662f65ba2be95d03818f691f99d1f94a64`

| top-level area | files |
|---|---|
| LICENSE | 1 |
| SKILL.md | 1 |
| agents | 3 |
| assets | 1 |
| references | 3 |
| scripts | 2 |

| extension | files |
|---|---|
| (none) | 1 |
| .md | 7 |
| .py | 2 |
| .yaml | 1 |

## Conversion Mapping

| capability_id | class | node_kind | execution | gate | maturity |
|---|---|---|---|---|---|
| `check-paper-humanization-review` | verification | checker | mixed | none | operational |
| `check-paper-humanization-verification` | verification | checker | mixed | none | operational |
| `generation-humanization-reference` | generation | observer | llm | none | operational |
| `transform-paper-humanization-revision` | transformation | producer | mixed | required | operational |

## Decisions

- [x] 以 `snapshot-94bf438 @ 94bf4381eda4718de35f87ca8725cef16be3db63` 作为当前锚点。
- [x] extraction index 固定为 11 artifacts。
- [x] capability package 命名采用 kebab-case，并由 manifest/registry schema 强制。
- [x] 上游 workflow/state-machine 文本只进入审计与分析，流程权威由 graph profile 与 Gate/Decision 承接。
