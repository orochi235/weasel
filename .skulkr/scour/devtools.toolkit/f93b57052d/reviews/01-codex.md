# devtools.toolkit single-pass review

Reviewed the eighteen-file toolkit area at Weasel main commit `f93b57052d15f2a0fa558948cf98622d4121b6c0`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Toolkit tables, route reflection, resolution controls, and row identity | 1 |

## DEVTOOLSTOOLKIT-01 · P3 · Duplicate row suffixes can collide with literal keys

The helper at `packages/devtools/src/toolkit/gridCells.tsx:20` assigns a repeated key a numeric suffix without reserving that suffix against original keys. A second occurrence of a key and a literal key ending in that generated suffix can get the same row ID. The Resolution table includes action IDs in its input keys, so two rows can share an identity in the grid even though they describe different actions.

Static review only. Stopped after one pass.
