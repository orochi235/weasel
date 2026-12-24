# labkit.undo: saturation

Repeated blind reviews of the area `labkit.undo` (26 files, 1245 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.20. `skulkr scour report labkit.undo` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.94 |    $0.47 |     1.6 |
|   2 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.77 |    $0.85 |     1.0 |
|   3 | claude |        2 |   0 |        2 |   0 |   1 |        2.0 |    0.0 |     0.0% | $0.45 |    $1.08 |     1.1 |
|   4 | claude |        3 |   1 |        3 |   1 |   0 |        3.0 |    0.0 |     0.0% | $0.56 |    $0.91 |     1.2 |
|   5 | claude |        2 |   1 |        4 |   2 |   0 |        4.8 |    0.8 |    13.3% | $1.06 |    $0.95 |     1.7 |
|   6 | claude |        1 |   0 |        4 |   2 |   0 |        4.8 |    0.8 |    13.0% | $1.06 |    $1.21 |     2.1 |
|   7 | claude |        0 |   0 |        4 |   2 |   0 |        4.9 |    0.9 |    13.6% | $0.95 |    $1.45 |     2.0 |
|   8 | claude |        1 |   0 |        4 |   2 |   0 |        4.9 |    0.9 |    13.0% | $0.48 |    $1.57 |     1.1 |
|   9 | codex  |        0 |   0 |        4 |   2 |   0 |        4.9 |    0.9 |    13.3% | $0.14 |    $1.60 |     0.1 |
|  10 | codex  |        5 |   5 |        9 |   7 |   0 |       27.9 |   18.9 |    39.7% | $0.32 |    $0.75 |     1.2 |
|  11 | codex  |        7 |   2 |       11 |   4 |   5 |       12.5 |    1.5 |    13.3% | $0.35 |    $0.64 |     1.3 |
|  12 | codex  |        4 |   1 |       12 |   5 |   2 |       17.7 |    5.7 |    16.6% | $0.40 |    $0.62 |     1.8 |
|  13 | codex  |        8 |   4 |       16 |   8 |   3 |       25.8 |    9.8 |    20.9% | $0.34 |    $0.49 |     1.4 |
|  14 | codex  |        5 |   0 |       16 |   8 |   1 |       29.0 |   13.0 |    19.1% | $0.32 |    $0.51 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        15 |       18 |       14.0 |   46.0 |    71.9% |       – |
| claude × codex | Chapman   |         – |       16 |       64.0 |   48.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                               | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Stamp pruning drops timestamps for entries on retained, reopenable history branches, so stampOf falls back to the rounded history timestamp | packages/labkit/src/undo/historyStamps.ts:20                                        |     – |      0 |     0 | medium   |
| D2  | Page switcher produces dotted clean paths (report.v2) that the dev/preview middleware rejects, so the page isn't served                     | packages/labkit/src/vite/labRoutes.ts:44                                            |     – |      0 |     0 | low      |
| D3  | A re-offered camera leaves the guides' target stale or null, because the withdraw updater runs after the new offer's synchronous write      | packages/labkit/src/rulers/trialGuides.ts:93 (useTrialGuides, offer)                |     1 |      5 |     0 | high     |
| D4  | When the rulers option is written inline, the rulers are rebuilt and offered again on every render                                          | packages/labkit/src/rulers/useTrialRulers.ts:25 (useOfferedRulers)                  |     1 |      5 |     0 | medium   |
| D5  | stateOp keeps `before` by reference, so a value mutated in place after the snapshot undoes to the mutated value instead of the original     | packages/labkit/src/undo/stateOp.ts:13 (stateOp)                                    |     4 |      1 |     0 | low      |
| D6  | A stateOp whose value reads back as undefined after the change never redoes                                                                 | packages/labkit/src/undo/stateOp.ts:16 (stateOp)                                    |     5 |      1 |     0 | low      |
| D7  | Pruning stamps can lose the ordering of a live undo branch                                                                                  | packages/labkit/src/undo/historyStamps.ts:14 (heldIds)                              |    10 |      0 |     5 | medium   |
| D8  | A failed history restore still advances the global restored timestamp                                                                       | packages/labkit/src/undo/historyStamps.ts:68 (restoringStamps)                      |    10 |      0 |     5 | medium   |
| D9  | The Interstellar live panel discards edits                                                                                                  | packages/labkit/src/theme/Interstellar.stories.tsx:127 (LivePanelPreview)           |    10 |      0 |     5 | low      |
| D10 | Clean routing rejects valid pages whose names begin with two dots                                                                           | packages/labkit/src/vite/labRoutes.ts:48 (pageUrlFor)                               |    10 |      0 |     3 | low      |
| D11 | A live step that rejects late resumes the expired test's error handler                                                                      | packages/labkit/src/testing/liveTest.ts:43 (live)                                   |    10 |      0 |     3 | low      |
| D12 | The Interstellar story renders the active Forge theme instead of Interstellar                                                               | packages/labkit/src/theme/Interstellar.stories.tsx:146 (Overview)                   |    11 |      0 |     1 | medium   |
| D13 | When a best-effort history restore is rejected, the incoming stamps stay installed                                                          | packages/labkit/src/undo/historyStamps.ts:70 (restoringStamps)                      |    11 |      0 |     2 | medium   |
| D14 | Clean URLs ending in .html cannot address pages whose file names have two .html suffixes                                                    | packages/labkit/src/vite/labRoutes.ts:46 (pageUrlFor)                               |    12 |      0 |     1 | low      |
| D15 | A camera can snap using another camera's zoom                                                                                               | packages/labkit/src/rulers/trialGuides.ts:98 (useTrialGuides)                       |    13 |      0 |     1 | medium   |
| D16 | Clean page routes can return HTML to a client that explicitly refuses it                                                                    | packages/labkit/src/vite/labRoutes.ts:22 (isDocumentRequest)                        |    13 |      0 |     1 | low      |
| D17 | The backdrop example wraps a color list in an invalid extra array                                                                           | packages/labkit/src/theme/Interstellar.stories.tsx:93 (NebulaPreview)               |    13 |      0 |     1 | low      |
| D18 | The theme swatches overflow a narrow preview                                                                                                | packages/labkit/src/theme/Interstellar.stories.less:67 (.lk-theme-doc__swatch-grid) |    13 |      0 |     1 | low      |
