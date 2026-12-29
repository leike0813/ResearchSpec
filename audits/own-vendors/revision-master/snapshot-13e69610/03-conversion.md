# Own Vendor Anchor Conversion — revision-master @ snapshot-13e69610

- registry subset SHA-256: `4e31342aee7fed085cb1f97c1996aebae264e7cee8ad1bc26b1a58d9e108d05f`
- packages tree SHA-256: `8715b8c4c217db87258c3735e382516a3bb7797f47bbcb257f0dd19baaee5bf1`
- capability count: 5 · operational: 5

## Capability Packages

| capability_id | title | class | node_kind | execution | gate | maturity | in/out | knowledge | validators | files | manifest sha12 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `analysis-review-response-manuscript-analysis` | Review Response Manuscript Analysis | analysis | producer | mixed | none | operational | 1/1 | 6 | 1 | 38 | `eccbfd2ec9cc` |
| `design-review-response-intake` | Review Response Intake | design | producer | mixed | none | operational | 4/2 | 6 | 1 | 40 | `678e26990197` |
| `design-review-response-workboard-planning` | Review Response Workboard Planning | design | producer | mixed | required | operational | 1/1 | 9 | 1 | 41 | `c8c7ca950f43` |
| `generation-review-response-round` | Review Response Round | generation | producer | mixed | required | operational | 1/4 | 10 | 1 | 45 | `87b6ba11ded8` |
| `transform-review-response-comment-atomization` | Review Response Comment Atomization | transformation | producer | mixed | required | operational | 1/2 | 9 | 1 | 41 | `7cf392f9e256` |

## Verification

- [x] `pnpm revision-master:author` twice: byte-identical
- [x] `pnpm capability:parity`
- [x] `pnpm check` / `pnpm lint`
- [x] full test suite
