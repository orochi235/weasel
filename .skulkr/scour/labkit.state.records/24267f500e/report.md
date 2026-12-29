# labkit.state.records: saturation

Repeated blind reviews of the area `labkit.state.records` (15 files, 1581 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D59 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.41. `skulkr ledger report labkit.state.records` rewrites this file from the ledger.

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
|   7 | codex  |        6 |   6 |       44 |  24 |   7 |       79.3 |   35.3 |    24.3% | $0.33 |    $0.04 |     1.1 |
|   8 | codex  |        6 |   3 |       47 |  24 |  10 |       72.2 |   25.2 |    22.3% | $0.35 |    $0.05 |     1.5 |
|   9 | codex  |        6 |   3 |       50 |  26 |   9 |       83.4 |   33.4 |    23.5% | $0.39 |    $0.05 |     1.8 |
|  10 | codex  |        8 |   2 |       51 |  24 |  11 |       74.6 |   23.6 |    20.0% | $0.40 |    $0.06 |     1.7 |
|  11 | codex  |        6 |   1 |       52 |  25 |   9 |       83.6 |   31.6 |    20.3% | $0.38 |    $0.06 |     1.6 |
|  12 | codex  |       10 |   9 |       61 |  34 |   9 |      119.9 |   58.9 |    26.2% | $0.52 |    $0.06 |     3.3 |
|  13 | codex  |       11 |   8 |       69 |  39 |  12 |      127.5 |   58.5 |    27.5% | $0.64 |    $0.07 |     3.8 |
|  14 | codex  |        8 |   3 |       72 |  39 |  13 |      126.3 |   54.3 |    25.9% | $0.43 |    $0.07 |     2.4 |
|  15 | codex  |       10 |   3 |       75 |  36 |  19 |      106.8 |   31.8 |    21.9% | $0.54 |    $0.07 |     3.0 |
|  16 | codex  |        6 |   0 |       75 |  35 |  15 |      113.3 |   38.3 |    20.8% | $0.50 |    $0.08 |     2.9 |
|  17 | codex  |        9 |   0 |       75 |  33 |  14 |      111.6 |   36.6 |    18.7% | $0.48 |    $0.09 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       23 |       28.3 |    5.3 |    12.1% |       – |
| all sources | Chao2     |        18 |       75 |       17.0 |   36.7 |    18.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                                              | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The snapshot menu can show the same records in different orders across tabs and after reload.               | packages/labkit/src/state/labRecordReads.ts:58                                     |     1 |     4 | low      |
| D2  | An empty trial ID makes useTrialId throw inside its provider                                                | packages/labkit/src/state/context.tsx:65 (useTrialId)                              |     2 |     5 | low      |
| D3  | Empty trial IDs are written but cannot be read back                                                         | packages/labkit/src/state/labRecords.ts:51 (parseRecordName)                       |     2 |     5 | low      |
| D4  | A partial migration can be accepted as complete on the next open                                            | packages/labkit/src/state/openLabStore.ts:274 (writeConfirmed)                     |     2 |     5 | high     |
| D5  | Folding legacy buckets can delete another lab's current trial                                               | packages/labkit/src/state/openLabStore.ts:197 (foldOldStorage)                     |     2 |     3 | medium   |
| D6  | Null entries in a legacy document crash hydration                                                           | packages/labkit/src/state/hydrate.ts:143 (hydrated)                                |     2 |     5 | medium   |
| D7  | Reordering trials can overwrite an unrelated edit from another tab                                          | packages/labkit/src/state/labRecordWrites.ts:109 (writeTrialChanges)               |     2 |     2 | medium   |
| D8  | A remote write from a newer labkit can still change the live store                                          | packages/labkit/src/state/labRecordReads.ts:93 (remoteState)                       |     2 |     1 | medium   |
| D9  | Edits triggered by a remote store notification are lost on reload                                           | packages/labkit/src/state/bindLabStore.ts:38 (bindLabStore)                        |     2 |     4 | medium   |
| D10 | Closing during a late migration allows storage writes after close resolves                                  | packages/labkit/src/state/openLabStore.ts:90 (bindOpened)                          |     2 |     4 | medium   |
| D11 | Opening persistence during render leaks a cache when React abandons the render                              | packages/labkit/src/state/Persistence.tsx:27 (Persistence)                         |     2 |     4 | medium   |
| D12 | Adding an instrument after open leaves its saved state in serialized form                                   | packages/labkit/src/state/hydrate.ts:130 (rehydrated)                              |     2 |     3 | medium   |
| D13 | Rehydration ignores migrations that change structured-clone configuration values                            | packages/labkit/src/state/hydrate.ts:130 (rehydrated)                              |     2 |     1 | low      |
| D14 | A lab with persistence disabled still queues unwritable records                                             | packages/labkit/src/state/openLabStore.ts:83 (bindOpened)                          |     2 |     1 | medium   |
| D15 | A remote trial reset can leave its previous instrument undo active                                          | packages/labkit/src/state/labRecordReads.ts:37 (remoteTrial)                       |     2 |     3 | medium   |
| D16 | Two tabs can fold the same legacy document and overwrite a post-migration edit                              | packages/labkit/src/state/openLabStore.ts:248 (foldOldStorage)                     |     2 |     2 | medium   |
| D17 | Legacy theme keys returned as JSON text lose the saved mode                                                 | packages/labkit/src/state/document.ts:114 (readLegacyDocument)                     |     2 |     3 | low      |
| D18 | An abandoned singleton render can persist its initial trial                                                 | packages/labkit/src/state/SingletonExperiment.tsx:44 (SingletonExperimentProvider) |     3 |     1 | medium   |
| D19 | Migration readback rejects cyclic state that IndexedDB stored successfully                                  | packages/labkit/src/state/openLabStore.ts:276 (writeConfirmed)                     |     3 |     1 | medium   |
| D20 | A new lab can miss trials already present when its first meta record arrives                                | packages/labkit/src/state/labRecordReads.ts:110 (remoteState)                      |     3 |     1 | medium   |
| D21 | A queued mode change can overwrite a newer lab's version marker                                             | packages/labkit/src/state/bindLabStore.ts:41 (bindLabStore)                        |     3 |     2 | high     |
| D22 | Legacy layout keys can alias another lab's current layout record                                            | packages/labkit/src/state/labRecords.ts:8 (labPrefix)                              |     3 |     2 | medium   |
| D23 | A malformed undock entry can crash an otherwise readable trial                                              | packages/labkit/src/state/document.ts:167 (normalizeDocument)                      |     3 |     1 | low      |
| D24 | Discarded unreadable trials leave their order entries in memory                                             | packages/labkit/src/state/labRecordWrites.ts:67 (deleteDiscarded)                  |     3 |     4 | low      |
| D25 | Undo after an instrument upgrade can restore a config from the old schema                                   | packages/labkit/src/state/hydrate.ts:53 (hydrateTrials)                            |     3 |     1 | medium   |
| D26 | Binding after a late read can leave subscriptions installed if serialization throws.                        | packages/labkit/src/state/bindLabStore.ts:53 (bindLabStore)                        |     4 |     1 | medium   |
| D27 | An edit made by a store subscriber during a late merge can be lost on reload.                               | packages/labkit/src/state/openLabStore.ts:129 (mergeLate)                          |     4 |     1 | medium   |
| D28 | A bad legacy entry can make folding throw before hydration can isolate the entry.                           | packages/labkit/src/state/labRecords.ts:80 (recordsOfDocument)                     |     4 |     2 | medium   |
| D29 | Persistence renders editable children after a failed read.                                                  | packages/labkit/src/state/Persistence.tsx:27 (Persistence)                         |     4 |     1 | medium   |
| D30 | Read-only labs queue a tombstone for each trial they create and close.                                      | packages/labkit/src/state/bindLabStore.ts:38 (bindLabStore)                        |     4 |     1 | low      |
| D31 | A lone UTF-16 surrogate causes storage key construction to throw.                                           | packages/labkit/src/state/labRecords.ts:9 (labPrefix)                              |     4 |     2 | low      |
| D32 | Reading an older record set does not announce its successful upgrade.                                       | packages/labkit/src/state/openLabStore.ts:170 (readLab)                            |     5 |     1 | medium   |
| D33 | A standalone Persistence and a Lab using the same default key miss each other's live writes.                | packages/labkit/src/state/Persistence.tsx:27 (Persistence)                         |     5 |     1 | medium   |
| D34 | Reset can persist stale undo history for an unmounted instrument.                                           | packages/labkit/src/state/bindLabStore.ts:28 (bindLabStore)                        |     5 |     1 | medium   |
| D35 | A newer meta record arriving during startup can bypass the write guard.                                     | packages/labkit/src/state/openLabStore.ts:81 (bindOpened)                          |     5 |     2 | medium   |
| D36 | Rewriting an orderless trial can change its position only in other tabs.                                    | packages/labkit/src/state/labRecordReads.ts:36 (remoteTrial)                       |     6 |     1 | low      |
| D37 | If the first metadata write fails, reopening hides trial records that were written successfully.            | packages/labkit/src/state/openLabStore.ts:167 (readLab)                            |     6 |     1 | medium   |
| D38 | Closing a singleton's trial leaves its children mounted without a trial.                                    | packages/labkit/src/state/SingletonExperiment.tsx:61 (SingletonExperimentProvider) |     6 |     1 | medium   |
| D39 | Labs sharing a cache ignore each other's edits                                                              | packages/labkit/src/state/bindLabStore.ts:79 (bindLabStore)                        |     7 |     5 | medium   |
| D40 | Migration rewrites can overwrite edits made during late hydration                                           | packages/labkit/src/state/bindLabStore.ts:125 (writeAtBinding)                     |     7 |     5 | medium   |
| D41 | Reopening during the last close can load stale records                                                      | packages/labkit/src/state/labStorage.ts:54 (holdRecords)                           |     7 |     4 | medium   |
| D42 | Closing during a failed initial read reports success while dropping trial edits                             | packages/labkit/src/state/openLabStore.ts:99 (bindOpened)                          |     7 |     1 | medium   |
| D43 | Encoded lab keys can claim another lab's legacy layout                                                      | packages/labkit/src/state/labRecords.ts:36 (labPrefix)                             |     7 |     3 | medium   |
| D44 | A remote trial with a missing order can jump on reload                                                      | packages/labkit/src/state/labRecordReads.ts:42 (remoteTrial)                       |     7 |     1 | low      |
| D45 | Singleton widgets can overwrite their saved values before the first read succeeds                           | packages/labkit/src/state/SingletonExperiment.tsx:61 (SingletonExperimentProvider) |     8 |     3 | medium   |
| D46 | Reset loses a trial's seeded settings after a config field rename                                           | packages/labkit/src/state/hydrate.ts:118 (hydrateTrials)                           |     8 |     1 | medium   |
| D47 | A late replacement can keep undo steps from the trial it replaced                                           | packages/labkit/src/state/openLabStore.ts:149 (mergeLate)                          |     8 |     1 | medium   |
| D48 | A remote history update can be replaced by the history from before it                                       | packages/labkit/src/state/bindLabStore.ts:68 (bindLabStore)                        |     9 |     2 | medium   |
| D49 | An instrument swap decodes a trial after its config migration has already failed                            | packages/labkit/src/state/hydrate.ts:200 (rehydratedTrial)                         |     9 |     2 | medium   |
| D50 | Remounting a fallback accumulates callbacks on a shared unread cache                                        | packages/labkit/src/state/Persistence.tsx:41 (useRead)                             |     9 |     1 | low      |
| D51 | Instrument replacement leaves saved undo encoded with the previous codec                                    | packages/labkit/src/state/hydrate.ts:200 (rehydratedTrial)                         |    10 |     2 | medium   |
| D52 | An unread shared cache retains each closed lab until storage recovers                                       | packages/labkit/src/state/openLabStore.ts:75 (bindOpened)                          |    10 |     1 | low      |
| D53 | A released cache handle can still persist writes while another holder keeps the cache open                  | packages/labkit/src/state/labStorage.ts:51 (holdRecords)                           |    11 |     1 | medium   |
| D54 | An early remote change can undo an edit made in response to the late merge                                  | packages/labkit/src/state/bindLabStore.ts:115 (bindLabStore)                       |    12 |     3 | medium   |
| D55 | A newer-version meta record dropping out of the applied batch lets its trial changes through                | packages/labkit/src/state/bindLabStore.ts:95 (bindLabStore)                        |    12 |     2 | medium   |
| D56 | Reordering a stale trial can save the wrong order                                                           | packages/labkit/src/state/labRecordWrites.ts:112 (writeTrialChanges)               |    12 |     3 | medium   |
| D57 | Renaming an Auto setting migrates its pinned value but loses its Auto selection                             | packages/labkit/src/state/hydrate.ts:154 (hydrateTrials)                           |    12 |     3 | medium   |
| D58 | A late read can erase saved undocked panels for an unreadable trial                                         | packages/labkit/src/state/openLabStore.ts:184 (mergeLate)                          |    12 |     1 | low      |
| D59 | Reopened persistence providers can show children before the new cache has read                              | packages/labkit/src/state/Persistence.tsx:31 (Persistence)                         |    12 |     5 | medium   |
| D60 | A late replacement inherits the stale codec mark of the trial it replaced                                   | packages/labkit/src/state/openLabStore.ts:184 (mergeLate)                          |    12 |     3 | medium   |
| D61 | An early mode edit from an older tab can leave migrated records stamped with the old version                | packages/labkit/src/state/bindLabStore.ts:137 (writeRewrite)                       |    12 |     1 | medium   |
| D62 | A late read leaves the snapshot array in a different order from a fresh open                                | packages/labkit/src/state/openLabStore.ts:177 (mergeLate)                          |    12 |     4 | low      |
| D63 | A compatible instrument swap leaves mounted undo entries in the previous runtime shape                      | packages/labkit/src/state/hydrate.ts:261 (carriedTrial)                            |    13 |     4 | medium   |
| D64 | Reordering a trial with a stale codec changes its position only in memory                                   | packages/labkit/src/state/bindLabStore.ts:48 (bindLabStore)                        |    13 |     3 | medium   |
| D65 | Closing an already-bound lab still accepts store mutations until the next microtask                         | packages/labkit/src/state/openLabStore.ts:122 (bindOpened)                         |    13 |     3 | low      |
| D66 | A cloned trial can share mutable state with its source                                                      | packages/labkit/src/state/cloneTrialState.ts:14 (cloneTrialState)                  |    13 |     2 | medium   |
| D67 | A record subscriber can persist an older mode over the newer mode it just set                               | packages/labkit/src/state/labRecordWrites.ts:170 (writeStoreChanges)               |    13 |     4 | medium   |
| D68 | A read-only transition remounts an already-loaded Persistence subtree                                       | packages/labkit/src/state/Persistence.tsx:31 (Persistence)                         |    13 |     1 | medium   |
| D69 | Reopening during the last flush can attach a lab to the closing cache                                       | packages/labkit/src/state/labStorage.ts:78 (holdRecords)                           |    13 |     2 | medium   |
| D70 | One lab's late-bind failure disables writes for every holder of its cache                                   | packages/labkit/src/state/openLabStore.ts:112 (bindOpened)                         |    13 |     2 | medium   |
| D71 | A reopened singleton can expose its initial state before the stored trial has loaded                        | packages/labkit/src/state/SingletonExperiment.tsx:63 (SingletonExperimentProvider) |    14 |     1 | medium   |
| D72 | Discarding an unreadable trial can delete a replacement that is open and working                            | packages/labkit/src/state/labRecordWrites.ts:67 (deleteDiscarded)                  |    14 |     1 | medium   |
| D73 | A remotely repaired trial loses its undocked panels until reload                                            | packages/labkit/src/state/labRecordReads.ts:43 (remoteTrial)                       |    14 |     1 | medium   |
| D74 | Editing one trial can revert a sibling lab's pending orderless-trial edit                                   | packages/labkit/src/state/bindLabStore.ts:59 (bindLabStore)                        |    15 |     1 | medium   |
| D75 | Editing a title in response to a remote load can persist the previous undo                                  | packages/labkit/src/state/bindLabStore.ts:79 (bindLabStore)                        |    15 |     1 | medium   |
| D76 | Late recovery ignores the theme of a successfully read legacy document when its migration cannot be written | packages/labkit/src/state/openLabStore.ts:169 (mergeLate)                          |    15 |     2 | low      |
