# editor.hooks: saturation

Repeated blind reviews of the area `editor.hooks` (11 files, 843 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.07. `skulkr scour report editor.hooks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |        9 |   9 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.45 |    $0.05 |     1.4 |
|   3 | codex  |       13 |   9 |       20 |  16 |   4 |       41.3 |   21.3 |    53.3% | $0.57 |    $0.06 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       18 |       30.3 |   12.3 |    40.5% |       – |
| all sources | Chao2     |         4 |       20 |        3.0 |   24.0 |    57.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                                           | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Switching documents or storage cancels the pending debounced autosave, dropping the previous document's unsaved edits                          | packages/editor/src/useAutosave.ts:91                                           |     1 |     1 | medium   |
| D2  | A stale font-permission refusal reaches the latest refusal callback and switches off a newer preference                                        | packages/editor/src/useMachineFontOutlines.ts:29                                |     1 |     1 | low      |
| D3  | Toolbar row height change pans the camera too far under a scaled ancestor because the hook divides by camera zoom but not the ancestor's scale | apps/draw/src/useHoldContentUnderChrome.ts:26                                   |     – |     0 | low      |
| D4  | Stale font-outline enrollment refusal resets the preference to false, overriding a newer enable                                                | apps/draw/src/useMachineFontOutlines.ts:19                                      |     – |     0 | low      |
| D5  | Local autosave can roll back to the value from before another writer's successful save                                                         | packages/editor/src/useAutosave.ts:76 (useAutosave)                             |     2 |     1 | medium   |
| D6  | Unmounting the editor leaves machine font outlines enabled                                                                                     | packages/editor/src/useMachineFontOutlines.ts:38 (useMachineFontOutlines)       |     2 |     2 | medium   |
| D7  | A chrome element removed for a row change leaves the canvas displaced                                                                          | packages/editor/src/useHoldContentUnderChrome.ts:27 (useHoldContentUnderChrome) |     2 |     1 | medium   |
| D8  | Document values returned by the snapshot reader share decoded typed arrays                                                                     | packages/editor/src/snapshot.ts:77 (docFromSnapshot)                            |     2 |     1 | medium   |
| D9  | Registry upgrades run twice when the snapshot reader adopts pages                                                                              | packages/editor/src/snapshot.ts:102 (nodeSpecsFromSnapshot)                     |     2 |     2 | medium   |
| D10 | Single-page settling resets zoom on a flipped horizontal axis                                                                                  | packages/editor/src/usePageSettle.ts:92 (usePageSettle)                         |     2 |     2 | medium   |
| D11 | A single-page fit can be lost if the workspace shrinks before the idle callback                                                                | packages/editor/src/usePageSettle.ts:78 (usePageSettle)                         |     2 |     2 | medium   |
| D12 | Going to a zero-area page can forget the requested page immediately                                                                            | packages/editor/src/usePages.ts:117 (usePages)                                  |     2 |     1 | medium   |
| D13 | A scene edit can be missed when the host hides before a new save is scheduled                                                                  | packages/editor/src/useSessionPersistence.ts:96 (useSessionPersistence)         |     2 |     1 | high     |
| D14 | Autosave retains a local-storage cache for every key it has ever saved                                                                         | packages/editor/src/useAutosave.ts:47 (useAutosave)                             |     3 |     1 | medium   |
| D15 | Chrome compensation keeps observing a detached strip when the ref target changes                                                               | packages/editor/src/useHoldContentUnderChrome.ts:36 (useHoldContentUnderChrome) |     3 |     1 | low      |
| D16 | A guide being dragged remains a snap target at its old position                                                                                | packages/editor/src/useEditorRulers.ts:45 (useEditorRulers)                     |     3 |     1 | low      |
| D17 | A view mirrored on both axes repeatedly receives the same settle target                                                                        | packages/editor/src/usePageSettle.ts:28 (near)                                  |     3 |     1 | low      |
| D18 | Step can repeatedly target the same narrow page without advancing to it                                                                        | packages/editor/src/usePages.ts:115 (usePages)                                  |     3 |     1 | medium   |
| D19 | Using one storage key for both session entries silently drops undo history                                                                     | packages/editor/src/useSessionPersistence.ts:111 (useSessionPersistence)        |     3 |     1 | medium   |
| D20 | A StrictMode effect replay restores and reports loaded history twice                                                                           | packages/editor/src/useSessionPersistence.ts:70 (useSessionPersistence)         |     3 |     1 | low      |
| D21 | Page navigation discards a visit requested before the workspace is measured                                                                    | packages/editor/src/usePages.ts:114 (usePages)                                  |     3 |     1 | low      |
| D22 | A rejected custom history load can delete a different stored undo stack                                                                        | packages/editor/src/useSessionPersistence.ts:86 (useSessionPersistence)         |     3 |     1 | medium   |
