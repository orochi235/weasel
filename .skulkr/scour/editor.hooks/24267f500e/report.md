# editor.hooks: saturation

Repeated blind reviews of the area `editor.hooks` (12 files, 843 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D26 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr ledger report editor.hooks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |        9 |   9 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.45 |    $0.05 |     1.4 |
|   3 | codex  |       13 |   9 |       20 |  16 |   4 |       41.3 |   21.3 |    53.3% | $0.57 |    $0.06 |     2.2 |
|   4 | codex  |       11 |  11 |       31 |  27 |   4 |       99.3 |   68.3 |    70.2% | $0.57 |    $0.06 |     4.7 |
|   5 | codex  |        8 |   4 |       35 |  27 |   8 |       71.5 |   36.5 |    54.7% | $0.48 |    $0.06 |     4.7 |
|   6 | codex  |        7 |   2 |       37 |  26 |   9 |       68.3 |   31.3 |    45.7% | $0.50 |    $0.07 |     4.4 |
|   7 | codex  |       12 |   4 |       41 |  26 |  10 |       70.0 |   29.0 |    36.6% | $0.61 |    $0.08 |     5.5 |
|   8 | codex  |       10 |   5 |       46 |  30 |   9 |       89.8 |   43.8 |    37.9% | $0.60 |    $0.09 |     5.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       26 |       41.7 |   15.7 |    24.2% |       – |
| all sources | Chao2     |         9 |       46 |        8.0 |   44.4 |    38.2% |       – |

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
| D23 | A failed newer capture can lose its leave retry when an older write succeeds                                                                   | packages/editor/src/useAutosave.ts:104 (useAutosaveSource)                      |     4 |     1 | medium   |
| D24 | Writes to a new target wait behind a slow write to the old target                                                                              | packages/editor/src/useAutosave.ts:113 (useAutosaveSource)                      |     4 |     3 | medium   |
| D25 | Snapshot adoption can report the same skipped derivation twice                                                                                 | packages/editor/src/snapshot.ts:103 (nodeSpecsFromSnapshot)                     |     4 |     4 | low      |
| D26 | An animated visit forgets the requested page on its first intermediate frame                                                                   | packages/editor/src/usePageVisit.ts:102 (usePageVisit)                          |     4 |     5 | medium   |
| D27 | Moving a page during a visit can leave the animation headed for its old location                                                               | packages/editor/src/usePageVisit.ts:49 (usePageFollow)                          |     4 |     1 | medium   |
| D28 | The chrome compensation includes unrelated wrapping when both changes land together                                                            | packages/editor/src/useHoldContentUnderChrome.ts:40 (useHoldContentUnderChrome) |     4 |     2 | low      |
| D29 | Stepping skips pages whose paper the editor still draws                                                                                        | packages/editor/src/usePages.ts:112 (usePages)                                  |     4 |     1 | medium   |
| D30 | A resize can settle onto a neighbor instead of refitting the page that was fitted                                                              | packages/editor/src/usePageSettle.ts:99 (useSettledPage)                        |     4 |     3 | medium   |
| D31 | Drawing on the pasteboard snaps to the nearest page's grid instead of the fallback grid                                                        | packages/editor/src/usePageGrid.ts:60 (usePageGrid)                             |     4 |     2 | medium   |
| D32 | Replacing the scene in a mounted editor can overwrite the new scene's saved undo stack                                                         | packages/editor/src/useSessionPersistence.ts:75 (useSessionPersistence)         |     4 |     2 | medium   |
| D33 | Completion of an old save is delivered to the new target's reporter                                                                            | packages/editor/src/useSessionPersistence.ts:132 (useSessionPersistence)        |     4 |     4 | medium   |
| D34 | Page migration calls the application data migrator on structural nodes with undefined data                                                     | packages/editor/src/snapshot.ts:104 (nodeSpecsFromSnapshot)                     |     5 |     3 | medium   |
| D35 | Single-page settling can center the view on a hidden page                                                                                      | packages/editor/src/usePageSettle.ts:99 (useSettledPage)                        |     5 |     2 | medium   |
| D36 | Autosave retains every intermediate document while storage is stalled                                                                          | packages/editor/src/useAutosave.ts:113 (useAutosaveSource)                      |     5 |     2 | medium   |
| D37 | Chrome compensation uses the horizontal scale to measure vertical growth                                                                       | packages/editor/src/useHoldContentUnderChrome.ts:8 (layoutHeight)               |     5 |     3 | low      |
| D38 | An autosave queued by an unmount can overwrite a newer save made after remount                                                                 | packages/editor/src/useAutosave.ts:113 (useAutosaveSource)                      |     6 |     1 | medium   |
| D39 | Adding fallback pages can put them on a layer the destination scene lacks                                                                      | packages/editor/src/snapshot.ts:60 (adoptSnapshotPages)                         |     6 |     1 | medium   |
| D40 | Page navigation can choose a hidden page as its destination                                                                                    | packages/editor/src/usePages.ts:97 (usePages)                                   |     7 |     1 | medium   |
| D41 | Document clipboard shortcuts can run in the middle of a drag                                                                                   | packages/editor/src/useDocClipboard.ts:10 (DOC_CLIPBOARD_KEYS)                  |     7 |     1 | medium   |
| D42 | Unmounting persistence can break undo on a scene that stays open                                                                               | packages/editor/src/useSessionPersistence.ts:68 (useSessionPersistence)         |     7 |     1 | medium   |
| D43 | A value-equal ruler origin rebuilds the rulers contribution during a drag                                                                      | packages/editor/src/useEditorRulers.ts:47 (useEditorRulers)                     |     7 |     1 | medium   |
| D44 | A failed save is abandoned when switching autosave targets                                                                                     | packages/editor/src/useAutosave.ts:126 (useAutosaveSource)                      |     8 |     1 | medium   |
| D45 | A busy save blocks the latest edit from starting on pagehide                                                                                   | packages/editor/src/useAutosave.ts:113 (useAutosaveSource)                      |     8 |     1 | medium   |
| D46 | The view stops following the held page after a deletion fallback                                                                               | packages/editor/src/usePageVisit.ts:107 (usePageVisit)                          |     8 |     1 | low      |
| D47 | A queued autosave can begin writing while a hold is active                                                                                     | packages/editor/src/useAutosave.ts:113 (useAutosaveSource)                      |     8 |     1 | medium   |
| D48 | Flushing an old autosave target can save the replacement document under the old key                                                            | packages/editor/src/useAutosave.ts:127 (useAutosaveSource)                      |     8 |     1 | high     |
