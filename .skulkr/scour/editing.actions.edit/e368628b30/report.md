# editing.actions.edit: saturation

Repeated blind reviews of the area `editing.actions.edit` (16 files, 1264 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.40. `skulkr scour report editing.actions.edit` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.13 |    $0.15 |     0.2 |
|   3 | codex  |        9 |   9 |       11 |  11 |   0 |       47.7 |   36.7 |    90.9% | $0.50 |    $0.07 |     2.2 |
|   4 | codex  |        7 |   4 |       15 |  12 |   3 |       33.0 |   18.0 |    57.1% | $0.44 |    $0.08 |     1.7 |
|   5 | codex  |        7 |   0 |       15 |   8 |   4 |       21.4 |    6.4 |    25.6% | $0.35 |    $0.11 |     1.3 |
|   6 | codex  |        6 |   2 |       17 |  10 |   3 |       30.9 |   13.9 |    28.8% | $0.38 |    $0.12 |     1.4 |
|   7 | codex  |        7 |   0 |       17 |   8 |   3 |       26.1 |    9.1 |    18.7% | $0.46 |    $0.14 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       19.8 |    4.8 |    13.3% |       – |
| all sources | Chao2     |         7 |       17 |        7.0 |    9.1 |    18.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                                | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A sparse four-slot RGBA array passes validation because Array.every skips holes, so undefined channels are written into the anchor's color | packages/editing/src/actions/edit/setVertexColor.ts:16                               |     1 |     1 | low      |
| D2  | Paint gesture commit overwrites the whole fill/stroke record from gesture-start state, reverting concurrent edits to other paint fields    | packages/editing/src/actions/edit/createPaintAction.ts:178                           |     2 |     1 | medium   |
| D3  | Paint commit can skip a child that stopped inheriting during the gesture                                                                   | packages/editing/src/actions/edit/createPaintAction.ts:185 (createPaintAction onEnd) |     3 |     5 | medium   |
| D4  | Painting an inherited unpainted stroke discards its authored width and dash                                                                | packages/editing/src/actions/edit/paintInheritance.ts:20 (paintBaseOf)               |     3 |     3 | medium   |
| D5  | Ungrouping two nested groups moves the inner members above unrelated siblings                                                              | packages/editing/src/actions/edit/group.ts:201 (ungroupOps)                          |     3 |     2 | medium   |
| D6  | Ungrouping removes the appearance of children that inherit the group's paint                                                               | packages/editing/src/actions/edit/group.ts:206 (ungroupOps)                          |     3 |     5 | medium   |
| D7  | Grouping inheriting members under a new default group makes their paint disappear                                                          | packages/editing/src/actions/edit/group.ts:107 (groupAction run)                     |     3 |     5 | medium   |
| D8  | A paint gesture attempts to write targets that became locked after it started                                                              | packages/editing/src/actions/edit/createPaintAction.ts:185 (createPaintAction onEnd) |     3 |     3 | medium   |
| D9  | Duplicate offsets the copy's pose while leaving its stored path at the source                                                              | packages/editing/src/actions/edit/duplicate.ts:51 (copySelection)                    |     3 |     2 | medium   |
| D10 | Duplicate and nudge use different leaders for the same 3D selection                                                                        | packages/editing/src/actions/edit/duplicate.ts:54 (copySelection)                    |     3 |     1 | low      |
| D11 | Select All leaves an out-of-scope selection when the current view has no selectable nodes                                                  | packages/editing/src/actions/edit/selectAll.ts:41 (selectAllAction run)              |     3 |     3 | medium   |
| D12 | Select All can select a group whose deletion removes hidden artwork                                                                        | packages/editing/src/actions/edit/selectAll.ts:37 (selectAllAction)                  |     4 |     1 | medium   |
| D13 | Paint previews mask concurrent edits to other data fields                                                                                  | packages/editing/src/actions/edit/createPaintAction.ts:110 (refreshPreviews)         |     4 |     2 | medium   |
| D14 | Duplicate is enabled when the scene forbids inserting the copies                                                                           | packages/editing/src/actions/edit/duplicate.ts:113 (duplicateAction)                 |     4 |     1 | medium   |
| D15 | An open paint gesture can write to a replacement node with the same ID                                                                     | packages/editing/src/actions/edit/createPaintAction.ts:121 (rebase)                  |     4 |     1 | medium   |
| D16 | Painting three selected generations breaks the innermost node's inheritance                                                                | packages/editing/src/actions/edit/createPaintAction.ts:102 (writeFor)                |     6 |     1 | medium   |
| D17 | Duplicating a derived mark alone leaves its copy over the original                                                                         | packages/editing/src/actions/edit/duplicate.ts:56 (copySelection)                    |     6 |     1 | medium   |
