# Own Vendor Anchor Conversion — chinese-patent-helper @ snapshot-e358703

- registry subset SHA-256: `1568392fe3360285bbf794a5ac2d90a901f99ad9d96382ba9e45a0719eea0268`
- packages tree SHA-256: `d67773002d67ef4b3b645bf93e98f56438024a9bcdae4ba3d7b4134beb881b27`
- capability count: 1 · operational: 1

## Capability Packages

| capability_id | title | class | node_kind | execution | gate | maturity | in/out | knowledge | validators | files | manifest sha12 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `generation-chinese-patent-filing` | 中国专利申报材料 | generation | producer | mixed | advisory | operational | 2/1 | 15 | 1 | 17 | `95dac569ef7d` |

## Delivery Assets

| path | sha256 |
|---|---|
| `skills/capabilities/generation-chinese-patent-filing/assets/sRGB-v4.icc` | `d25e5802044c70ad354c8931ae945814a1826aa954ebe9e74efb68945c3ce2fd` |
| `skills/capabilities/generation-chinese-patent-filing/assets/WORD转XML编辑器五书模板文件.docx` | `e52e39abec20f433c635e0586109465371ba7f5c144a01845e5dd49d04844c21` |

## Verification

- [x] `pnpm chinese-patent-helper:author` twice: byte-identical
- [x] `pnpm capability:parity`
- [x] `pnpm check` / `pnpm lint`
- [x] full test suite
