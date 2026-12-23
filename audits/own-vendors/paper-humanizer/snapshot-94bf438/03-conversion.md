# Own Vendor Anchor Conversion — paper-humanizer @ snapshot-94bf438

- registry subset SHA-256: `aada0376b2666fce3ac1942f4b5edde8487dea535fbd61dda47e1b52d2ec5ab5`
- packages tree SHA-256: `e10f3539022a0c60ae5bdbf35ffabb09ba701c02441c25243613c778bd881ec4`
- capability count: 4 · operational: 4

## Capability Packages

| capability_id | title | class | node_kind | execution | gate | maturity | in/out | knowledge | validators | files | manifest sha12 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `check-paper-humanization-review` | Paper Humanization Review | verification | checker | mixed | none | operational | 2/2 | 5 | 1 | 8 | `fae1207af1bc` |
| `check-paper-humanization-verification` | Paper Humanization Verification | verification | checker | mixed | none | operational | 3/1 | 5 | 1 | 8 | `8720dbdb9dc8` |
| `generation-humanization-reference` | Paper Humanizer Reference Mode | generation | observer | llm | none | operational | 0/0 | 1 | 1 | 3 | `2745ad1581e8` |
| `transform-paper-humanization-revision` | Paper Humanization Revision | transformation | producer | mixed | required | operational | 2/2 | 4 | 1 | 7 | `1c6ccfa73bed` |

## Delivery Assets

| path | sha256 |
|---|---|
| `hooks/paper-humanizer/guard.md` | `3f2a140803f2623b8dab2c66190c306f65def1691315ac7804c06f74ad13e6f3` |
| `hooks/paper-humanizer/inject.cjs` | `02398ab616b3fcd2626c83b23c220f49663d2701e0490d6fce848c1fa2c1fbae` |
| `hooks/paper-humanizer/LICENSE` | `4ac4810254ab36d45419141aeb8e69bf50652cfafe5b2dab947d06d44e5cbf96` |

## Verification

- [x] `pnpm paper-humanizer:author` twice: byte-identical
- [x] `pnpm capability:parity`
- [x] `pnpm check` / `pnpm lint`
- [x] full test suite
