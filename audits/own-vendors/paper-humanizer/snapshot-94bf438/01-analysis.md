# Own Vendor Anchor Analysis — paper-humanizer @ snapshot-94bf438

- upstream: snapshot-94bf438 @ 94bf4381eda4718de35f87ca8725cef16be3db63
- maintenance skill SHA-256: `ed8a88286a97789225afa90ffb548084ca9fff4356a3dc303bdee16e9a630571`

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
