# Own Vendor Anchor Conversion — paper-humanizer @ snapshot-94bf438

- registry subset SHA-256: `44e02ec0f7eeb19f0c340675d968f5723ede8d10c8df45b8128f26d91acc99c6`
- packages tree SHA-256: `480cb295cac2d4158bf4e4f8712b91604223876db491f75d962b22f4ed92b08f`
- capability count: 4 · operational: 4

## Capability Packages

| capability_id | title | class | node_kind | execution | gate | maturity | in/out | knowledge | validators | files | manifest sha12 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `check-paper-humanization-review` | Paper Humanization Review | verification | checker | mixed | none | operational | 2/2 | 5 | 1 | 8 | `c71f5c697d28` |
| `check-paper-humanization-verification` | Paper Humanization Verification | verification | checker | mixed | none | operational | 3/1 | 5 | 1 | 8 | `8720dbdb9dc8` |
| `generation-humanization-reference` | Paper Humanizer Reference Mode | generation | observer | llm | none | operational | 0/0 | 1 | 1 | 3 | `2745ad1581e8` |
| `transform-paper-humanization-revision` | Paper Humanization Revision | transformation | producer | mixed | required | operational | 2/2 | 4 | 1 | 7 | `0aaa07f0b99d` |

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
