# apps.guide-stoat.src.steps.23-containers_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.23-containers_2` (16 files, 1003 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.19. `skulkr scour report apps.guide-stoat.src.steps.23-containers_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.18 |    $0.03 |     1.0 |
|   2 | codex     |        5 |   3 |       10 |   8 |   2 |       18.0 |    8.0 |    44.4% | $0.40 |    $0.06 |     1.8 |
|   3 | codex     |        9 |   3 |       13 |   7 |   4 |       17.1 |    4.1 |    21.2% | $0.36 |    $0.07 |     1.6 |
|   4 | codex     |        8 |   1 |       14 |   6 |   3 |       18.5 |    4.5 |    15.5% | $0.39 |    $0.10 |     1.8 |
|   5 | codex     |        6 |   1 |       15 |   7 |   1 |       23.4 |    8.4 |    18.7% | $0.35 |    $0.11 |     1.4 |
|   6 | carryover |        1 |   1 |       16 |   8 |   1 |       27.7 |   11.7 |    21.2% | $0.16 |    $0.12 |     0.2 |
|   7 | codex     |        5 |   4 |       20 |  12 |   0 |       76.6 |   56.6 |    28.4% | $0.50 |    $0.12 |     2.6 |
|   8 | codex     |        8 |   5 |       25 |  14 |   3 |       53.6 |   28.6 |    26.9% | $0.64 |    $0.12 |     3.3 |
|   9 | codex     |        4 |   0 |       25 |  12 |   4 |       41.0 |   16.0 |    20.9% | $0.76 |    $0.15 |     3.3 |
|  10 | codex     |       12 |   7 |       32 |  17 |   5 |       58.0 |   26.0 |    24.5% | $0.60 |    $0.14 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| carryover         | Chao2     |         1 |        1 |          – |      – |        – |       – |
| codex             | Chao2     |         4 |       17 |       23.1 |    6.1 |    22.6% |       – |
| all sources       | Chao2     |        10 |       32 |       10.0 |   31.0 |    49.2% |       – |
| codex × carryover | Chapman   |         – |       32 |       63.0 |   31.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                      | where                                                                                | first | codex | carryover | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | A non-box hit can prevent connecting to a box underneath it                                                                                                                                 | apps/guide-stoat/src/steps/23-containers/connect.ts:51 (boxAt)                       |     1 |     1 |         0 | medium   |
| D2  | A connection can commit after its source is deleted                                                                                                                                         | apps/guide-stoat/src/steps/23-containers/connect.ts:77 (connectAction)               |     1 |     1 |         0 | low      |
| D3  | Add box stays enabled when the lane is locked                                                                                                                                               | apps/guide-stoat/src/steps/23-containers/edits.ts:31 (canAddBox)                     |     1 |     5 |         0 | medium   |
| D4  | Start’s color slider attempts to edit a locked box                                                                                                                                          | apps/guide-stoat/src/steps/23-containers/edits.ts:80 (setBoxColor)                   |     1 |     4 |         0 | medium   |
| D5  | One locked box can prevent Recolor from editing any box                                                                                                                                     | apps/guide-stoat/src/steps/23-containers/edits.ts:61 (recolor)                       |     1 |     5 |         0 | medium   |
| D6  | A slow earlier Open can replace the result of a later Open                                                                                                                                  | apps/guide-stoat/src/steps/23-containers/file.ts:29 (openFromFile)                   |     1 |     3 |         0 | medium   |
| D7  | Resizing an opening box leaves its label centered in the old rectangle                                                                                                                      | apps/guide-stoat/src/steps/23-containers/document.ts:40 (label)                      |     1 |     5 |         0 | medium   |
| D8  | Add box reuses the label of a surviving box                                                                                                                                                 | apps/guide-stoat/src/steps/23-containers/edits.ts:43 (addBox)                        |     2 |     3 |         0 | low      |
| D9  | Connection drags snap to hidden boxes                                                                                                                                                       | apps/guide-stoat/src/steps/23-containers/centers.ts:17 (BOX_CENTERS.collect)         |     2 |     1 |         0 | medium   |
| D10 | The guide's scene example starts inside an array with no opening declaration                                                                                                                | apps/guide-stoat/src/steps/23-containers/document.ts:61 (create-stoat-scene snippet) |     2 |     1 |         0 | low      |
| D11 | Open accepts box data that the inspector cannot read                                                                                                                                        | apps/guide-stoat/src/steps/23-containers/file.ts:29 (openFromFile)                   |     3 |     1 |         0 | medium   |
| D12 | Drawing a box advances the Add box label and palette                                                                                                                                        | apps/guide-stoat/src/steps/23-containers/edits.ts:21 (addedBoxesOf)                  |     3 |     3 |         0 | low      |
| D13 | Duplicating a lane child bypasses the four-box limit                                                                                                                                        | apps/guide-stoat/src/steps/23-containers/lane.ts:22 (LaneDrops)                      |     3 |     3 |         0 | medium   |
| D14 | A Shift-click on a connection handle has no handler                                                                                                                                         | apps/guide-stoat/src/steps/23-containers/connect.ts:109 (connectContribution)        |     4 |     1 |         0 | low      |
| D15 | Move group and Turn group can target a non-group after opening a document                                                                                                                   | apps/guide-stoat/src/steps/23-containers/commands.ts:44 (canPoseGroup)               |     5 |     1 |         0 | low      |
| D16 | Recolor attempts to edit locked boxes                                                                                                                                                       | apps/guide-stoat/src/steps/20-schemas/edits.ts:48 (recolor)                          |     – |     0 |         0 | medium   |
| D17 | The Start color slider attempts writes after Start is locked                                                                                                                                | apps/guide-stoat/src/steps/20-schemas/edits.ts:68 (setBoxColor)                      |     – |     0 |         0 | medium   |
| D18 | Add box remains available on a locked boxes layer                                                                                                                                           | apps/guide-stoat/src/steps/20-schemas/edits.ts:30 (addBox)                           |     – |     0 |         0 | medium   |
| D19 | Canceling the Start color drag can replace its gradient                                                                                                                                     | apps/guide-stoat/src/steps/20-schemas/edits.ts:68 (setBoxColor)                      |     – |     0 |         0 | medium   |
| D20 | Add box counts boxes made by unrelated tools and reuses surviving labels                                                                                                                    | apps/guide-stoat/src/steps/30-kit/edits.ts:43 (addBox)                               |     – |     0 |         0 | low      |
| D21 | Direct Add box calls can overfill a lane past its slot capacity                                                                                                                             | apps/guide-stoat/src/steps/30-kit/edits.ts:42 (addBox)                               |     – |     0 |         0 | low      |
| D22 | A modified click on the connection handle, or a drag with a modifier outside the snap roles, is claimed by the handle's surface but matches no binding, so it is dropped with a dev warning | apps/guide-stoat/src/steps/23-containers/connect.ts:109 (click binding)              |     6 |     0 |         1 | low      |
| D23 | Zoom Out can zoom in after Fit page                                                                                                                                                         | apps/guide-stoat/src/steps/23-containers/commands.ts:59 (commandsOf)                 |     7 |     2 |         0 | medium   |
| D24 | Next page can navigate to paper the canvas deliberately hides                                                                                                                               | apps/guide-stoat/src/steps/23-containers/commands.ts:107 (commandsOf)                |     7 |     4 |         0 | medium   |
| D25 | Opening a document leaves the previous document's guides active after clearing their undo entries                                                                                           | apps/guide-stoat/src/steps/23-containers/file.ts:37 (openFromFile)                   |     7 |     3 |         0 | medium   |
| D26 | Lane slots allow ordinary widened boxes to overlap their neighbors                                                                                                                          | apps/guide-stoat/src/steps/23-containers/lane.ts:14 (LANE_LAYOUT)                    |     7 |     1 |         0 | medium   |
| D27 | Rounded boxes intercept clicks in their empty corners                                                                                                                                       | apps/guide-stoat/src/steps/23-containers/drawBox.ts:22 (BOX_PAINTER)                 |     8 |     2 |         0 | low      |
| D28 | Links between boxes in the same lane disappear on release                                                                                                                                   | apps/guide-stoat/src/steps/23-containers/connect.ts:23 (addLink)                     |     8 |     1 |         0 | medium   |
| D29 | Group can put a non-box child in a lane slot                                                                                                                                                | apps/guide-stoat/src/steps/23-containers/lane.ts:14 (LANE_LAYOUT)                    |     8 |     2 |         0 | medium   |
| D30 | Add box can silently add to a hidden lane                                                                                                                                                   | apps/guide-stoat/src/steps/23-containers/edits.ts:34 (laneOf)                        |     8 |     2 |         0 | medium   |
| D31 | Opening fit can capture the canvas before the sidebar settles                                                                                                                               | apps/guide-stoat/src/steps/23-containers/commands.ts:47 (useOpeningFit)              |     8 |     2 |         0 | medium   |
| D32 | Releasing a connector over its source can link to a box covered by the source                                                                                                               | apps/guide-stoat/src/steps/23-containers/connect.ts:54 (boxAt)                       |    10 |     1 |         0 | medium   |
| D33 | Connecting to a box can fail when a guide snaps the release point just outside it                                                                                                           | apps/guide-stoat/src/steps/23-containers/connect.ts:88 (connectAction)               |    10 |     1 |         0 | medium   |
| D34 | A connector can snap to the center of a box it cannot link to                                                                                                                               | apps/guide-stoat/src/steps/23-containers/connect.ts:68 (connectAction)               |    10 |     1 |         0 | medium   |
| D35 | Holding Shift leaves the connector preview unconstrained                                                                                                                                    | apps/guide-stoat/src/steps/23-containers/connect.ts:67 (connectAction)               |    10 |     1 |         0 | low      |
| D36 | A connection in progress can attach to a replacement box that has the same id as its source                                                                                                 | apps/guide-stoat/src/steps/23-containers/connect.ts:75 (source)                      |    10 |     1 |         0 | medium   |
| D37 | Fit page and Next page stay enabled after opening a Stoat file with no pages                                                                                                                | apps/guide-stoat/src/steps/23-containers/commands.ts:97 (commandsOf)                 |    10 |     1 |         0 | low      |
| D38 | Fit page can use the canvas width from before a resize                                                                                                                                      | apps/guide-stoat/src/steps/23-containers/commands.ts:33 (sizeOf)                     |    10 |     1 |         0 | low      |
