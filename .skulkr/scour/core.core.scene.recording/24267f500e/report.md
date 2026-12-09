# core.core.scene.recording: saturation

Repeated blind reviews of the area `core.core.scene.recording` (13 files, 1206 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.75. `skulkr scour report core.core.scene.recording` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.07 |    $0.54 |     2.4 |
|   2 | claude |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.73 |    $0.60 |     1.6 |
|   3 | claude |        4 |   3 |        6 |   5 |   1 |        9.3 |    3.3 |    59.5% | $0.93 |    $0.45 |     2.4 |
|   4 | claude |        2 |   2 |        8 |   7 |   1 |       15.9 |    7.9 |    71.0% | $0.85 |    $0.45 |     2.0 |
|   5 | claude |        1 |   0 |        8 |   7 |   0 |       24.8 |   16.8 |    64.6% | $1.02 |    $0.58 |     2.4 |
|   6 | claude |        2 |   0 |        8 |   5 |   2 |       13.2 |    5.2 |    35.9% | $1.05 |    $0.71 |     2.5 |
|   7 | claude |        1 |   0 |        8 |   4 |   3 |       10.3 |    2.3 |    24.6% | $1.46 |    $0.89 |     3.3 |
|   8 | codex  |        0 |   0 |        8 |   4 |   3 |       10.3 |    2.3 |    25.3% | $0.21 |    $0.91 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        0 |        0.0 |    0.0 |     0.0% |       – |
| claude         | Chao2     |         7 |        8 |       10.3 |    2.3 |    24.6% |       – |
| all sources    | Chao2     |         9 |        8 |        8.0 |    2.4 |    25.9% |       – |
| claude × codex | Chapman   |         – |        8 |        8.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                         | where                                                                                                                                                     | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | `loadState` localizes a save under `opts.composition` but the scene folds and checks it under its own                                                                          | packages/core/src/core/scene/scene.ts:225 (buildScene → loadState)                                                                                        |     1 |      2 |     0 | low      |
| D2  | `loadState` narrows every session's selection silently, so an opened session's selection subscribers never hear the change                                                     | packages/core/src/core/scene/scene.ts:234 (loadState → sessions.keepLegal)                                                                                |     1 |      1 |     0 | low      |
| D3  | A journal opened on scene.history inside an accessor-supplied journal stays in `opened` forever after the outer journal closes, so loadState refuses for the life of the scene | packages/core/src/core/scene/sceneJournals.ts:107 (createSceneJournals.begin)                                                                             |     2 |      3 |     0 | medium   |
| D4  | A sequential generateId throws on insert after reloading a document of more than 1000 nodes                                                                                    | packages/core/src/core/scene/scene.ts:52 (freshIds)                                                                                                       |     3 |      1 |     0 | medium   |
| D5  | getPose for an id the scene no longer holds throws a TypeError instead of failing cleanly                                                                                      | packages/core/src/core/scene/scenePoseAdapter.ts:13 (scenePoseAdapter.getPose); packages/core/src/core/scene/sceneMutators.ts:105 (documentReads.getPose) |     3 |      2 |     0 | low      |
| D6  | foldable reports the wrong cause when a node's parent is missing from the save                                                                                                 | packages/core/src/core/scene/rigidFoldable.ts:23 (foldable)                                                                                               |     3 |      1 |     0 | low      |
| D7  | foldable refuses to load a node whose container is an envelope group, even though no fold reads that container's pose                                                          | packages/core/src/core/scene/rigidFoldable.ts:22 (foldable)                                                                                               |     4 |      2 |     0 | medium   |
| D8  | A journal whose cancel throws stays in opened forever, so loadState is refused for the rest of the session                                                                     | packages/core/src/core/scene/sceneJournals.ts:59 (wrapJournal cancel)                                                                                     |     4 |      1 |     0 | low      |
