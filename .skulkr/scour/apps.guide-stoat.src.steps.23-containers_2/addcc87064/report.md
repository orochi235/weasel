# apps.guide-stoat.src.steps.23-containers_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.23-containers_2` (18 files, 1003 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.55, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.25. `skulkr scour report apps.guide-stoat.src.steps.23-containers_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.18 |    $0.03 |     1.0 |
|   2 | codex  |        5 |   3 |       10 |   8 |   2 |       18.0 |    8.0 |    44.4% | $0.40 |    $0.06 |     1.8 |
|   3 | codex  |        9 |   3 |       13 |   7 |   4 |       17.1 |    4.1 |    21.2% | $0.36 |    $0.07 |     1.6 |
|   4 | codex  |        8 |   1 |       14 |   6 |   3 |       18.5 |    4.5 |    15.5% | $0.39 |    $0.10 |     1.8 |
|   5 | codex  |        6 |   1 |       15 |   7 |   1 |       23.4 |    8.4 |    18.7% | $0.35 |    $0.11 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       23.4 |    8.4 |    18.7% |       – |
| all sources | Chao2     |         5 |       15 |        5.0 |    8.4 |    18.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                       | where                                                                                | first | codex | severity |
|-----|------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A non-box hit can prevent connecting to a box underneath it                  | apps/guide-stoat/src/steps/23-containers/connect.ts:51 (boxAt)                       |     1 |     1 | medium   |
| D2  | A connection can commit after its source is deleted                          | apps/guide-stoat/src/steps/23-containers/connect.ts:77 (connectAction)               |     1 |     1 | low      |
| D3  | Add box stays enabled when the lane is locked                                | apps/guide-stoat/src/steps/23-containers/edits.ts:31 (canAddBox)                     |     1 |     5 | medium   |
| D4  | Start’s color slider attempts to edit a locked box                           | apps/guide-stoat/src/steps/23-containers/edits.ts:80 (setBoxColor)                   |     1 |     4 | medium   |
| D5  | One locked box can prevent Recolor from editing any box                      | apps/guide-stoat/src/steps/23-containers/edits.ts:61 (recolor)                       |     1 |     5 | medium   |
| D6  | A slow earlier Open can replace the result of a later Open                   | apps/guide-stoat/src/steps/23-containers/file.ts:29 (openFromFile)                   |     1 |     3 | medium   |
| D7  | Resizing an opening box leaves its label centered in the old rectangle       | apps/guide-stoat/src/steps/23-containers/document.ts:40 (label)                      |     1 |     2 | medium   |
| D8  | Add box reuses the label of a surviving box                                  | apps/guide-stoat/src/steps/23-containers/edits.ts:43 (addBox)                        |     2 |     3 | low      |
| D9  | Connection drags snap to hidden boxes                                        | apps/guide-stoat/src/steps/23-containers/centers.ts:17 (BOX_CENTERS.collect)         |     2 |     1 | medium   |
| D10 | The guide's scene example starts inside an array with no opening declaration | apps/guide-stoat/src/steps/23-containers/document.ts:61 (create-stoat-scene snippet) |     2 |     1 | low      |
| D11 | Open accepts box data that the inspector cannot read                         | apps/guide-stoat/src/steps/23-containers/file.ts:29 (openFromFile)                   |     3 |     1 | medium   |
| D12 | Drawing a box advances the Add box label and palette                         | apps/guide-stoat/src/steps/23-containers/edits.ts:21 (addedBoxesOf)                  |     3 |     3 | low      |
| D13 | Duplicating a lane child bypasses the four-box limit                         | apps/guide-stoat/src/steps/23-containers/lane.ts:22 (LaneDrops)                      |     3 |     3 | medium   |
| D14 | A Shift-click on a connection handle has no handler                          | apps/guide-stoat/src/steps/23-containers/connect.ts:109 (connectContribution)        |     4 |     1 | low      |
| D15 | Move group and Turn group can target a non-group after opening a document    | apps/guide-stoat/src/steps/23-containers/commands.ts:44 (canPoseGroup)               |     5 |     1 | low      |
| D16 | Recolor attempts to edit locked boxes                                        | apps/guide-stoat/src/steps/20-schemas/edits.ts:48 (recolor)                          |     – |     0 | medium   |
| D17 | The Start color slider attempts writes after Start is locked                 | apps/guide-stoat/src/steps/20-schemas/edits.ts:68 (setBoxColor)                      |     – |     0 | medium   |
| D18 | Add box remains available on a locked boxes layer                            | apps/guide-stoat/src/steps/20-schemas/edits.ts:30 (addBox)                           |     – |     0 | medium   |
| D19 | Canceling the Start color drag can replace its gradient                      | apps/guide-stoat/src/steps/20-schemas/edits.ts:68 (setBoxColor)                      |     – |     0 | medium   |
| D20 | Add box counts boxes made by unrelated tools and reuses surviving labels     | apps/guide-stoat/src/steps/30-kit/edits.ts:43 (addBox)                               |     – |     0 | low      |
| D21 | Direct Add box calls can overfill a lane past its slot capacity              | apps/guide-stoat/src/steps/30-kit/edits.ts:42 (addBox)                               |     – |     0 | low      |
