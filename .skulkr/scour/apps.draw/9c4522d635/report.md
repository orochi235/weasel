# apps.draw: saturation

Repeated blind reviews of the area `apps.draw` (16 files, 1342 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report apps.draw` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.21 |    $0.37 |     0.1 |
|   3 | codex  |        1 |   1 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.21 |    $0.58 |     0.2 |
|   4 | codex  |        7 |   7 |        8 |   7 |   1 |       15.9 |    7.9 |    71.0% | $0.40 |    $0.12 |     2.0 |
|   5 | codex  |        8 |   5 |       13 |  10 |   3 |       26.3 |   13.3 |    54.3% | $0.37 |    $0.10 |     1.8 |
|   6 | codex  |       12 |   5 |       18 |  10 |   6 |       24.9 |    6.9 |    28.8% | $0.51 |    $0.10 |     2.6 |
|   7 | codex  |        8 |   1 |       19 |  10 |   3 |       33.3 |   14.3 |    25.3% | $0.34 |    $0.12 |     1.5 |
|   8 | codex  |        7 |   1 |       20 |  10 |   3 |       34.6 |   14.6 |    21.4% | $0.29 |    $0.12 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       39.0 |   20.0 |    22.2% |       – |
| all sources | Chao2     |         8 |       20 |        8.0 |   14.6 |    21.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                                                                                               | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Export aliases in a multiline export list are not indexed because brace lists are matched only within single lines, so the aliased name cannot be looked up | apps/draw/vite-plugin-source-index/exportInfo.ts:48 (indexExports)                                                  |     1 |     2 | low      |
| D2  | Index keyed by bare name keeps the first declaration, so same-named declarations in different packages resolve to the wrong one                             | apps/draw/vite-plugin-source-index/exportInfo.ts:36 (and sourceLookup.ts:10)                                        |     3 |     2 | low      |
| D3  | The delete-and-undo test describes itself as manual-only even though CI runs it                                                                             | apps/draw/tests-e2e/delete-undo-zorder.spec.ts:5 (file header)                                                      |     4 |     5 | low      |
| D4  | Parallel Draw Playwright runs share the same Vite optimizer cache                                                                                           | apps/draw/vite.config.ts:30 (Draw Vite config)                                                                      |     4 |     2 | medium   |
| D5  | Factory-built actions are indexed under export names instead of their runtime IDs                                                                           | apps/draw/vite-plugin-trait-schemas/extract-actions.ts:57 (extractActions)                                          |     4 |     5 | medium   |
| D6  | The path schema loses the painted fill type when it reads the open-path override                                                                            | apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:72 (propertiesOfLiteral)                                      |     4 |     3 | low      |
| D7  | The narrow-preview regression test accepts a side-by-side layout                                                                                            | apps/draw/tests-e2e/asset-editor.spec.ts:126 (in a narrower window the panes give way rather than run off the edge) |     4 |     3 | low      |
| D8  | Source index invalidation leaves existing inspector tabs with stale source links                                                                            | apps/draw/vite-plugin-source-index.ts:57 (sourceIndexPlugin)                                                        |     4 |     1 | low      |
| D9  | The createArrangeOp schema omits the callable parameter used for computed arrangements                                                                      | apps/draw/vite-plugin-trait-schemas/extract-ops.ts:49 (paramsOf)                                                    |     4 |     4 | low      |
| D10 | The Prefs reorder test passes when the moved row disappears                                                                                                 | apps/draw/tests-e2e/asset-editor.spec.ts:142 (dragging a row above another reorders the group test)                 |     5 |     4 | medium   |
| D11 | The delete-and-undo test can capture the canvas before import completes                                                                                     | apps/draw/tests-e2e/delete-undo-zorder.spec.ts:82 (multi-delete + undo preserves paint order test)                  |     5 |     1 | low      |
| D12 | Valid shape schemas omit the inserted minimum size                                                                                                          | apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:36 (extractShapes)                                            |     5 |     2 | low      |
| D13 | Shape schemas label required input expressions as defaults                                                                                                  | apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:67 (propertiesOfLiteral)                                      |     5 |     1 | low      |
| D14 | Removing a schema entry module disables the entire inspector index                                                                                          | apps/draw/vite-plugin-trait-schemas/extract.ts:43 (extractTraitSchemas)                                             |     5 |     1 | medium   |
| D15 | The z-order comparison ignores swaps between neighboring colors                                                                                             | apps/draw/tests-e2e/delete-undo-zorder.spec.ts:142 (multi-delete + undo preserves paint order test)                 |     6 |     1 | low      |
| D16 | Documented callback-source opt-in misses bundled package callbacks                                                                                          | apps/draw/vite.config.ts:41 (Draw Vite config)                                                                      |     6 |     1 | medium   |
| D17 | The z-order test can pass after deleting only one rectangle                                                                                                 | apps/draw/tests-e2e/delete-undo-zorder.spec.ts:117 (multi-delete + undo preserves paint order test)                 |     6 |     3 | medium   |
| D18 | An empty remote URL starts a local server but leaves Playwright without its base URL                                                                        | apps/draw/tests-e2e/playwright.config.ts:19 (Playwright config)                                                     |     6 |     1 | low      |
| D19 | The path schema omits the representation field inserted by Spiro                                                                                            | apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:73 (propertiesOfLiteral)                                      |     6 |     1 | low      |
| D20 | Pencil shape schema shows the fitter for every stroke length                                                                                                | apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:45 (returnedLiteral)                                          |     7 |     1 | low      |
| D21 | The asset opening test never checks the preview it claims to verify, so a missing or broken preview passes                                                  | apps/draw/tests-e2e/asset-editor.spec.ts:109 (opening each asset draws its structure and preview)                   |     8 |     1 | low      |
