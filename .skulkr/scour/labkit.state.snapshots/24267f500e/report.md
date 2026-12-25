# labkit.state.snapshots: saturation

Repeated blind reviews of the area `labkit.state.snapshots` (17 files, 1338 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report labkit.state.snapshots` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        8 |   7 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $0.31 |    $0.06 |     1.2 |
|   3 | codex  |        9 |   5 |       13 |   8 |   5 |       17.3 |    4.3 |    27.4% | $0.38 |    $0.06 |     1.6 |
|   4 | codex  |       10 |   5 |       18 |  12 |   2 |       45.0 |   27.0 |    38.6% | $0.35 |    $0.07 |     1.4 |
|   5 | codex  |        8 |   2 |       20 |  12 |   3 |       39.2 |   19.2 |    29.6% | $0.45 |    $0.08 |     2.1 |
|   6 | codex  |       11 |   2 |       22 |  11 |   5 |       32.1 |   10.1 |    19.8% | $0.43 |    $0.09 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       24 |       38.5 |   14.5 |    23.5% |       – |
| all sources | Chao2     |         7 |       24 |        6.0 |   14.5 |    23.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                        | where                                                                  | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Store opened during render leaks subscriptions when the render is discarded before commit, since cleanup lives only in a passive effect                                       | packages/labkit/src/state/useOpenOnce.ts:32                            |     – |     0 | medium   |
| D2  | as3DView accepts a stored view with near equal to far, giving a degenerate perspective matrix                                                                                 | packages/labkit/src/state/view.ts:60 (as3DView)                        |     – |     0 | medium   |
| D3  | Loading a snapshot with no deserializer configured assigns the snapshot's state directly to the live trial, so in-place edits to nested trial state mutate the saved snapshot | packages/labkit/src/state/snapshots.ts:35                              |     1 |     4 | medium   |
| D4  | Snapshot loading keeps the target trial's clock when the saved trial had no clock                                                                                             | packages/labkit/src/state/snapshots.ts:41 (loadedFrom)                 |     2 |     1 | medium   |
| D5  | A snapshot can persist with the undo stack of the state it replaced                                                                                                           | packages/labkit/src/state/snapshotActions.ts:30 (snapshotActions)      |     2 |     5 | medium   |
| D6  | A failed snapshot load discards parked undo                                                                                                                                   | packages/labkit/src/state/snapshotActions.ts:31 (snapshotActions)      |     2 |     4 | medium   |
| D7  | Undo sources without stamps miss subsequent steps while their availability stays constant                                                                                     | packages/labkit/src/state/ownUndo.ts:64 (holdOwnUndo)                  |     2 |     5 | medium   |
| D8  | A second migrating tab can overwrite an edit made by the first tab                                                                                                            | packages/labkit/src/state/readLab.ts:168 (foldOldStorage)              |     2 |     5 | high     |
| D9  | Replacing an instrument can leave an obsolete tool selected when the new definition has no tools                                                                              | packages/labkit/src/state/store.ts:149 (withDeclaredTool)              |     2 |     2 | low      |
| D10 | React can reconnect a previously closed resource                                                                                                                              | packages/labkit/src/state/useOpenOnce.ts:26 (mount)                    |     2 |     3 | medium   |
| D11 | A partially written lab with a layout bypasses orphan record recovery                                                                                                         | packages/labkit/src/state/readLab.ts:110 (foldOldStorage)              |     3 |     2 | medium   |
| D12 | A throwing history serializer leaves orphaned close and restart listeners                                                                                                     | packages/labkit/src/state/ownUndo.ts:85 (holdOwnUndo)                  |     3 |     1 | low      |
| D13 | A persisted state setter cannot clear an optional value to undefined                                                                                                          | packages/labkit/src/state/usePersistedState.ts:60 (usePersistedState)  |     3 |     1 | medium   |
| D14 | Two different trial and section ID pairs can map to the same undocked panel key                                                                                               | packages/labkit/src/state/undock.ts:15 (panelKey)                      |     3 |     1 | low      |
| D15 | A stored field of view at or above 180 degrees is accepted as usable                                                                                                          | packages/labkit/src/state/view.ts:76 (as3DView)                        |     3 |     1 | low      |
| D16 | A snapshot serializer can leave saved state linked to the live instrument                                                                                                     | packages/labkit/src/state/snapshots.ts:21 (snapshotOf)                 |     4 |     2 | medium   |
| D17 | Writes can resurrect a parked undo stack superseded by another tab                                                                                                            | packages/labkit/src/state/ownUndo.ts:124 (ownUndoOf)                   |     4 |     2 | medium   |
| D18 | Replacing an instrument's codec can make previously saved snapshots unloadable                                                                                                | packages/labkit/src/state/store.ts:104 (setInstruments)                |     4 |     2 | medium   |
| D19 | Hook replacement can leave useTrialState on an obsolete config resolver                                                                                                       | packages/labkit/src/state/useTrialState.ts:31 (useTrialState)          |     4 |     1 | medium   |
| D20 | Legacy mixed undo steps retain session operations that cannot be rebuilt                                                                                                      | packages/labkit/src/state/savedUndo.ts:61 (isSessionStep)              |     4 |     1 | low      |
| D21 | Removing a legacy session step can strand a saved redo branch                                                                                                                 | packages/labkit/src/state/savedUndo.ts:66 (withoutSessionSteps)        |     5 |     1 | medium   |
| D22 | Quarantining old storage can publish previously incomplete records as a complete lab                                                                                          | packages/labkit/src/state/readLab.ts:137 (foldOldStorage)              |     5 |     1 | low      |
| D23 | Undocking a panel for a trial that already closed leaves an orphan panel record                                                                                               | packages/labkit/src/state/store.ts:78 (createLabStore undockPanel)     |     6 |     1 | low      |
| D24 | Replacing an instrument can publish old live state under an incompatible new serializer                                                                                       | packages/labkit/src/state/store.ts:107 (createLabStore setInstruments) |     6 |     1 | medium   |
