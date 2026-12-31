# labkit.state.snapshots: saturation

Repeated blind reviews of the area `labkit.state.snapshots` (21 files, 1338 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D26 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr ledger report labkit.state.snapshots` rewrites this file from the ledger.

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
|   7 | codex  |       10 |  10 |       32 |  21 |   5 |       69.8 |   37.8 |    34.1% | $0.51 |    $0.08 |     2.8 |
|   8 | codex  |        9 |   3 |       35 |  18 |  11 |       47.9 |   12.9 |    23.2% | $0.49 |    $0.09 |     2.8 |
|   9 | codex  |       12 |   4 |       39 |  20 |   7 |       64.4 |   25.4 |    23.6% | $0.55 |    $0.09 |     2.6 |
|  10 | codex  |       14 |   4 |       43 |  20 |  11 |       59.4 |   16.4 |    19.4% | $0.50 |    $0.10 |     2.6 |
|  11 | codex  |       13 |   4 |       47 |  20 |  14 |       60.0 |   13.0 |    16.6% | $0.64 |    $0.10 |     4.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       25 |       28.6 |    3.6 |    10.2% |       – |
| all sources | Chao2     |        12 |       49 |       11.0 |   15.8 |    18.3% |       – |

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
| D25 | Cleaning up an aliased legacy lab can delete another lab's newly written records                                                                                              | packages/labkit/src/state/readLab.ts:166 (foldOther)                   |     7 |     2 | medium   |
| D26 | A remote replacement can retain undo history for the state it replaced                                                                                                        | packages/labkit/src/state/ownUndo.ts:180 (retireOwnUndo)               |     7 |     5 | medium   |
| D27 | Kept-value callbacks receive the storage sentinel for undefined instead of undefined                                                                                          | packages/labkit/src/state/useKeptValues.ts:35 (useKeptValues)          |     7 |     5 | medium   |
| D28 | A persisted setter can recreate a closed trial's values                                                                                                                       | packages/labkit/src/state/usePersistedState.ts:76 (usePersistedState)  |     7 |     5 | medium   |
| D29 | Read readiness from an earlier mount bypasses a reopened provider's fallback                                                                                                  | packages/labkit/src/state/useRead.ts:23 (useRead)                      |     7 |     5 | medium   |
| D30 | Same-page labs can receive state already deserialized by the first lab                                                                                                        | packages/labkit/src/state/sharedRecords.ts:89 (heard)                  |     7 |     2 | medium   |
| D31 | Replacing an instrument leaves existing undo steps in its previous state shape                                                                                                | packages/labkit/src/state/store.ts:110 (setInstruments)                |     7 |     5 | high     |
| D32 | Restart counters retain closed trial IDs until another restart                                                                                                                | packages/labkit/src/state/trialRestarts.ts:48 (markTrialRestart)       |     7 |     4 | low      |
| D33 | History persistence misses distinct steps that share the same timestamp                                                                                                       | packages/labkit/src/state/ownUndo.ts:44 (stepKey)                      |     7 |     2 | medium   |
| D34 | Listing snapshots for an empty trial ID lists the entire lab's snapshots                                                                                                      | packages/labkit/src/state/snapshotActions.ts:83 (listSnapshots)        |     7 |     2 | low      |
| D35 | Opening an encoded lab can give a legacy neighbor's layout to the wrong lab                                                                                                   | packages/labkit/src/state/readLab.ts:135 (aliasedAt)                   |     8 |     2 | medium   |
| D36 | A write from another holder's subscriber is attributed to the outer holder                                                                                                    | packages/labkit/src/state/sharedRecords.ts:98 (seatsAt)                |     8 |     3 | medium   |
| D37 | A JSON-encoded legacy layout is dropped when it is the only old bucket                                                                                                        | packages/labkit/src/state/readLab.ts:218 (foldOldStorageNow)           |     8 |     1 | medium   |
| D38 | Partial auto-object edits outside Trial can pin values the hook never showed                                                                                                  | packages/labkit/src/state/useTrialState.ts:55 (useTrialState)          |     9 |     2 | medium   |
| D39 | Snapshot lists can disagree between tabs on which simultaneous save is first                                                                                                  | packages/labkit/src/state/snapshotActions.ts:84 (listSnapshots)        |     9 |     1 | low      |
| D40 | Dropping an inactive undo branch is missed by the persistence watcher                                                                                                         | packages/labkit/src/state/ownUndo.ts:44 (stepKey)                      |     9 |     2 | medium   |
| D41 | A failed snapshot config migration leaves an incompatible snapshot loadable                                                                                                   | packages/labkit/src/state/store.ts:117 (setInstruments)                |     9 |     2 | medium   |
| D42 | Superseded instrument history still reports steps for the current history                                                                                                     | packages/labkit/src/state/ownUndo.ts:102 (holdOwnUndo)                 |    10 |     1 | low      |
| D43 | A failed instrument swap can change which trials are writable                                                                                                                 | packages/labkit/src/state/store.ts:113 (setInstruments)                |    10 |     2 | medium   |
| D44 | Persisted state reserves a valid user object as its sentinel without escaping it                                                                                              | packages/labkit/src/state/usePersistedState.ts:20 (decoded)            |    10 |     1 | low      |
| D45 | A fallback open hydrates the same mutable values it seeds into the shared cache                                                                                               | packages/labkit/src/state/readLab.ts:324 (foldedElsewhere)             |    10 |     1 | medium   |
| D46 | A kept-value update that returns undefined deletes the record instead of storing undefined                                                                                    | packages/labkit/src/state/useKeptValues.ts:28 (useKeptValues)          |    11 |     1 | medium   |
| D47 | A second opener can write into a legacy fold before storage confirms it                                                                                                       | packages/labkit/src/state/readLab.ts:281 (foldOldStorageNow)           |    11 |     1 | medium   |
| D48 | Undo restoration skips the decoder for an undefined serialized state                                                                                                          | packages/labkit/src/state/savedUndo.ts:96 (withEditStates)             |    11 |     1 | medium   |
| D49 | Kept-value updates report success after their cache has closed                                                                                                                | packages/labkit/src/state/useKeptValues.ts:35 (useKeptValues)          |    11 |     1 | low      |
