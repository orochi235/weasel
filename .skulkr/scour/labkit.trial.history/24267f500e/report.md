# labkit.trial.history: saturation

Repeated blind reviews of the area `labkit.trial.history` (14 files, 803 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D25 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report labkit.trial.history` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       12 |  11 |       12 |  11 |   1 |       25.8 |   13.8 |    71.6% | $0.37 |    $0.03 |     2.6 |
|   3 | codex  |       14 |   7 |       19 |  12 |   6 |       27.0 |    8.0 |    29.6% | $0.38 |    $0.04 |     2.6 |
|   4 | codex  |       14 |   3 |       22 |  11 |   4 |       33.3 |   11.3 |    21.6% | $0.39 |    $0.05 |     2.6 |
|   5 | codex  |       13 |   1 |       23 |   8 |   5 |       28.1 |    5.1 |    11.3% | $0.46 |    $0.07 |     3.4 |
|   6 | codex  |        6 |   6 |       29 |  14 |   5 |       45.3 |   16.3 |    20.4% | $0.43 |    $0.07 |     1.8 |
|   7 | codex  |        8 |   2 |       31 |  10 |  11 |       34.9 |    3.9 |    10.8% | $0.52 |    $0.08 |     2.5 |
|   8 | codex  |        6 |   4 |       35 |  14 |   9 |       44.5 |    9.5 |    16.0% | $0.45 |    $0.09 |     2.1 |
|   9 | codex  |        5 |   0 |       35 |  13 |   7 |       45.7 |   10.7 |    14.5% | $0.36 |    $0.10 |     1.3 |
|  10 | codex  |        6 |   2 |       37 |  15 |   6 |       53.9 |   16.9 |    16.2% | $0.42 |    $0.10 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       22.4 |    8.4 |    21.1% |       – |
| all sources | Chao2     |        11 |       38 |       10.0 |   19.4 |    17.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                           | where                                                                    | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------|
| D1  | Unmounting one history consumer removes the registration for a shared history that another consumer still uses.                  | packages/labkit/src/trial/trialHistory.ts:119                            |     1 |     5 | medium   |
| D2  | An eyedropper rearms itself when the lab loupe returns                                                                           | packages/labkit/src/trial/loupeSwitch.ts:90 (useLoupeSwitch)             |     2 |     3 | medium   |
| D3  | Unmounting a shared sampler registration changes which remaining sampler wins                                                    | packages/labkit/src/trial/loupeSwitch.ts:51 (createLabLoupeSwitch)       |     2 |     3 | low      |
| D4  | Hooks in the instrument render callback miss the trial providers                                                                 | packages/labkit/src/trial/trialContent.tsx:59 (renderTrialContent)       |     2 |     4 | medium   |
| D5  | A setting written during layout is missed by the config-change hook                                                              | packages/labkit/src/trial/trialConfigChange.ts:23 (useTrialConfigChange) |     2 |     3 | medium   |
| D6  | Undo snapshots strip class state even for an instrument with a serializer                                                        | packages/labkit/src/trial/trialEditOp.ts:69 (trialEditOf)                |     2 |     4 | medium   |
| D7  | Adding a trial replaces non-record config defaults with an empty object                                                          | packages/labkit/src/trial/trialOps.ts:100 (addTrial)                     |     2 |     4 | medium   |
| D8  | Add and Reset initialize state with pinned defaults for auto settings                                                            | packages/labkit/src/trial/trialOps.ts:101 (addTrial)                     |     2 |     4 | medium   |
| D9  | A session-only guide edit prevents the instrument history from reloading                                                         | packages/labkit/src/trial/trialHistoryOf.ts:39 (trialHistoryOf)          |     2 |     3 | medium   |
| D10 | Server rendering the history hooks throws before any history is mounted                                                          | packages/labkit/src/trial/trialHistory.ts:129 (useMountedHistory)        |     2 |     2 | medium   |
| D11 | Cloning a trial strips the instrument state's class methods                                                                      | packages/labkit/src/trial/trialOps.ts:133 (cloneTrial)                   |     2 |     2 | medium   |
| D12 | The render context has a job property for instruments without jobs                                                               | packages/labkit/src/trial/renderContext.ts:55 (createRenderContext)      |     2 |     2 | low      |
| D13 | Running loupe cleanup twice can hide the toolbar while another lens remains mounted.                                             | packages/labkit/src/trial/loupeSwitch.ts:49 (createLabLoupeSwitch)       |     3 |     1 | low      |
| D14 | Replacing an instrument can change the enclosing trial's hook order.                                                             | packages/labkit/src/trial/trialContent.tsx:68 (renderTrialContent)       |     3 |     1 | medium   |
| D15 | The config-change handler misses writes to settings shared through over.                                                         | packages/labkit/src/trial/trialConfigChange.ts:15 (useTrialConfigChange) |     3 |     1 | medium   |
| D16 | Restoring history notifies subscribers before restoring its ordering stamps.                                                     | packages/labkit/src/trial/trialHistoryOf.ts:43 (trialHistoryOf)          |     3 |     3 | medium   |
| D17 | Repeated unsubscription can stop stamping while history subscribers remain active.                                               | packages/labkit/src/trial/trialHistoryOf.ts:30 (trialHistoryOf)          |     3 |     1 | low      |
| D18 | A restored edit cannot undo a state change whose previous value was undefined.                                                   | packages/labkit/src/trial/trialEditOp.ts:45 (trialEditOp)                |     3 |     1 | low      |
| D19 | Cloning a trial leaves nested annotations and the reset seed shared with the original.                                           | packages/labkit/src/trial/trialOps.ts:130 (cloneTrial)                   |     3 |     2 | low      |
| D20 | A settings write during a layout effect goes to the snapshot stack before the instrument history registers.                      | packages/labkit/src/trial/trialHistory.ts:99 (useTrialHistory)           |     4 |     2 | medium   |
| D21 | The README's Auto seed example opens the trial with its settings pinned.                                                         | packages/labkit/src/trial/trialOps.ts:98 (addTrial)                      |     4 |     1 | low      |
| D22 | An Auto seed can remove a required value from a field that never opted in to Auto.                                               | packages/labkit/src/trial/trialOps.ts:84 (openingAutoPaths)              |     4 |     1 | medium   |
| D23 | Unmounting a loupe can leave its sampler selected.                                                                               | packages/labkit/src/trial/loupeSwitch.ts:51 (createLabLoupeSwitch)       |     5 |     1 | low      |
| D24 | marksFirst uses the stale render-time marks.moves snapshot, so undo skips a newer annotation and undoes an older instrument edit | packages/labkit/src/trial/trialUndo.ts:77 (marksFirst)                   |     – |     0 | medium   |
| D25 | Removed sidebar sections leave their body hosts cached for the life of the trial                                                 | packages/labkit/src/trial/sectionBodies.tsx:38 (useSectionBodies)        |     6 |     5 | medium   |
| D26 | Replacing the last loupe in one commit can keep the eyedropper armed                                                             | packages/labkit/src/trial/loupeSwitch.ts:89 (useLoupeSwitch)             |     6 |     3 | low      |
| D27 | A child layout effect can write settings before the instrument registers its config handler, so the handler misses the write     | packages/labkit/src/trial/trialConfigChange.ts:27 (useTrialConfigChange) |     6 |     4 | medium   |
| D28 | A child layout effect can record settings on the wrong history                                                                   | packages/labkit/src/trial/trialHistory.ts:99 (useTrialHistory)           |     6 |     3 | medium   |
| D29 | A subsequent record write in the same batch can erase the Reset signal                                                           | packages/labkit/src/trial/trialResets.ts:27 (TrialResets)                |     6 |     4 | medium   |
| D30 | Edit op arguments permit a state-restoring step with a settings-only snapshot                                                    | packages/labkit/src/trial/trialEditOp.ts:22 (TrialEditArgs)              |     6 |     3 | medium   |
| D31 | The documented inline history source can trigger a render loop                                                                   | packages/labkit/src/trial/trialHistory.ts:99 (useTrialHistory)           |     7 |     1 | medium   |
| D32 | A seed cannot pin an auto map to an empty map                                                                                    | packages/labkit/src/trial/trialOps.ts:86 (openingAutoPaths)              |     7 |     1 | medium   |
| D33 | Config-change hook promises one undo step, but histories that split the edit record more than one                                | packages/labkit/src/trial/trialConfigChange.ts:15 (useTrialConfigChange) |     8 |     2 | medium   |
| D34 | Redo can replay a state edit before the earlier mark                                                                             | packages/labkit/src/trial/trialUndo.ts:82 (trialUndoBindings)            |     8 |     1 | low      |
| D35 | Replacing a mounted instrument can break the render hook order                                                                   | packages/labkit/src/trial/trialContent.tsx:51 (renderTrialContent)       |     8 |     1 | medium   |
| D36 | An empty seed replaces a Map-backed instrument's defaults and crashes Add                                                        | packages/labkit/src/trial/trialOps.ts:118 (addTrial)                     |     8 |     1 | medium   |
| D37 | Cloned trials can share nested reset-seed values with the original                                                               | packages/labkit/src/trial/trialOps.ts:155 (cloneTrial)                   |    10 |     1 | low      |
| D38 | Saving an edit can pass an absent state into the instrument's serializer                                                         | packages/labkit/src/trial/trialEditOp.ts:40 (copyOf)                     |    10 |     1 | medium   |
