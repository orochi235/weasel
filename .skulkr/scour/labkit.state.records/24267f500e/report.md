# labkit.state.records: saturation

Repeated blind reviews of the area `labkit.state.records` (14 files, 1581 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.08. `skulkr scour report labkit.state.records` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       17 |  16 |       17 |  16 |   1 |       47.0 |   30.0 |    79.0% | $0.30 |    $0.02 |     2.3 |
|   3 | codex  |       16 |   8 |       25 |  15 |  10 |       32.5 |    7.5 |    25.7% | $0.29 |    $0.02 |     2.3 |
|   4 | codex  |       16 |   6 |       31 |  17 |   8 |       44.5 |   13.5 |    25.4% | $0.27 |    $0.03 |     2.3 |
|   5 | codex  |       16 |   4 |       35 |  18 |   7 |       53.5 |   18.5 |    22.5% | $0.31 |    $0.03 |     2.4 |
|   6 | codex  |       17 |   3 |       38 |  18 |   7 |       57.3 |   19.3 |    18.5% | $0.32 |    $0.04 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       38 |       57.8 |   19.8 |    19.0% |       – |
| all sources | Chao2     |         7 |       38 |        6.0 |   19.8 |    19.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                           | where                                                                              | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The snapshot menu can show the same records in different orders across tabs and after reload.    | packages/labkit/src/state/labRecordReads.ts:58                                     |     1 |     4 | low      |
| D2  | An empty trial ID makes useTrialId throw inside its provider                                     | packages/labkit/src/state/context.tsx:65 (useTrialId)                              |     2 |     5 | low      |
| D3  | Empty trial IDs are written but cannot be read back                                              | packages/labkit/src/state/labRecords.ts:51 (parseRecordName)                       |     2 |     5 | low      |
| D4  | A partial migration can be accepted as complete on the next open                                 | packages/labkit/src/state/openLabStore.ts:274 (writeConfirmed)                     |     2 |     5 | high     |
| D5  | Folding legacy buckets can delete another lab's current trial                                    | packages/labkit/src/state/openLabStore.ts:197 (foldOldStorage)                     |     2 |     3 | medium   |
| D6  | Null entries in a legacy document crash hydration                                                | packages/labkit/src/state/hydrate.ts:143 (hydrated)                                |     2 |     5 | medium   |
| D7  | Reordering trials can overwrite an unrelated edit from another tab                               | packages/labkit/src/state/labRecordWrites.ts:109 (writeTrialChanges)               |     2 |     2 | medium   |
| D8  | A remote write from a newer labkit can still change the live store                               | packages/labkit/src/state/labRecordReads.ts:93 (remoteState)                       |     2 |     1 | medium   |
| D9  | Edits triggered by a remote store notification are lost on reload                                | packages/labkit/src/state/bindLabStore.ts:38 (bindLabStore)                        |     2 |     4 | medium   |
| D10 | Closing during a late migration allows storage writes after close resolves                       | packages/labkit/src/state/openLabStore.ts:90 (bindOpened)                          |     2 |     4 | medium   |
| D11 | Opening persistence during render leaks a cache when React abandons the render                   | packages/labkit/src/state/Persistence.tsx:27 (Persistence)                         |     2 |     4 | medium   |
| D12 | Adding an instrument after open leaves its saved state in serialized form                        | packages/labkit/src/state/hydrate.ts:130 (rehydrated)                              |     2 |     3 | medium   |
| D13 | Rehydration ignores migrations that change structured-clone configuration values                 | packages/labkit/src/state/hydrate.ts:130 (rehydrated)                              |     2 |     1 | low      |
| D14 | A lab with persistence disabled still queues unwritable records                                  | packages/labkit/src/state/openLabStore.ts:83 (bindOpened)                          |     2 |     1 | medium   |
| D15 | A remote trial reset can leave its previous instrument undo active                               | packages/labkit/src/state/labRecordReads.ts:37 (remoteTrial)                       |     2 |     3 | medium   |
| D16 | Two tabs can fold the same legacy document and overwrite a post-migration edit                   | packages/labkit/src/state/openLabStore.ts:248 (foldOldStorage)                     |     2 |     2 | medium   |
| D17 | Legacy theme keys returned as JSON text lose the saved mode                                      | packages/labkit/src/state/document.ts:114 (readLegacyDocument)                     |     2 |     3 | low      |
| D18 | An abandoned singleton render can persist its initial trial                                      | packages/labkit/src/state/SingletonExperiment.tsx:44 (SingletonExperimentProvider) |     3 |     1 | medium   |
| D19 | Migration readback rejects cyclic state that IndexedDB stored successfully                       | packages/labkit/src/state/openLabStore.ts:276 (writeConfirmed)                     |     3 |     1 | medium   |
| D20 | A new lab can miss trials already present when its first meta record arrives                     | packages/labkit/src/state/labRecordReads.ts:110 (remoteState)                      |     3 |     1 | medium   |
| D21 | A queued mode change can overwrite a newer lab's version marker                                  | packages/labkit/src/state/bindLabStore.ts:41 (bindLabStore)                        |     3 |     2 | high     |
| D22 | Legacy layout keys can alias another lab's current layout record                                 | packages/labkit/src/state/labRecords.ts:8 (labPrefix)                              |     3 |     2 | medium   |
| D23 | A malformed undock entry can crash an otherwise readable trial                                   | packages/labkit/src/state/document.ts:167 (normalizeDocument)                      |     3 |     1 | low      |
| D24 | Discarded unreadable trials leave their order entries in memory                                  | packages/labkit/src/state/labRecordWrites.ts:67 (deleteDiscarded)                  |     3 |     4 | low      |
| D25 | Undo after an instrument upgrade can restore a config from the old schema                        | packages/labkit/src/state/hydrate.ts:53 (hydrateTrials)                            |     3 |     1 | medium   |
| D26 | Binding after a late read can leave subscriptions installed if serialization throws.             | packages/labkit/src/state/bindLabStore.ts:53 (bindLabStore)                        |     4 |     1 | medium   |
| D27 | An edit made by a store subscriber during a late merge can be lost on reload.                    | packages/labkit/src/state/openLabStore.ts:129 (mergeLate)                          |     4 |     1 | medium   |
| D28 | A bad legacy entry can make folding throw before hydration can isolate the entry.                | packages/labkit/src/state/labRecords.ts:80 (recordsOfDocument)                     |     4 |     2 | medium   |
| D29 | Persistence renders editable children after a failed read.                                       | packages/labkit/src/state/Persistence.tsx:27 (Persistence)                         |     4 |     1 | medium   |
| D30 | Read-only labs queue a tombstone for each trial they create and close.                           | packages/labkit/src/state/bindLabStore.ts:38 (bindLabStore)                        |     4 |     1 | low      |
| D31 | A lone UTF-16 surrogate causes storage key construction to throw.                                | packages/labkit/src/state/labRecords.ts:9 (labPrefix)                              |     4 |     2 | low      |
| D32 | Reading an older record set does not announce its successful upgrade.                            | packages/labkit/src/state/openLabStore.ts:170 (readLab)                            |     5 |     1 | medium   |
| D33 | A standalone Persistence and a Lab using the same default key miss each other's live writes.     | packages/labkit/src/state/Persistence.tsx:27 (Persistence)                         |     5 |     1 | medium   |
| D34 | Reset can persist stale undo history for an unmounted instrument.                                | packages/labkit/src/state/bindLabStore.ts:28 (bindLabStore)                        |     5 |     1 | medium   |
| D35 | A newer meta record arriving during startup can bypass the write guard.                          | packages/labkit/src/state/openLabStore.ts:81 (bindOpened)                          |     5 |     2 | medium   |
| D36 | Rewriting an orderless trial can change its position only in other tabs.                         | packages/labkit/src/state/labRecordReads.ts:36 (remoteTrial)                       |     6 |     1 | low      |
| D37 | If the first metadata write fails, reopening hides trial records that were written successfully. | packages/labkit/src/state/openLabStore.ts:167 (readLab)                            |     6 |     1 | medium   |
| D38 | Closing a singleton's trial leaves its children mounted without a trial.                         | packages/labkit/src/state/SingletonExperiment.tsx:61 (SingletonExperimentProvider) |     6 |     1 | medium   |
