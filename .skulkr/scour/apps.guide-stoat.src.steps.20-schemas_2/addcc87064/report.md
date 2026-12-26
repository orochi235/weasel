# apps.guide-stoat.src.steps.20-schemas_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.20-schemas_2` (5 files, 810 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.35. `skulkr scour report apps.guide-stoat.src.steps.20-schemas_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.23 |    $0.03 |     1.6 |
|   2 | codex  |        7 |   2 |        9 |   4 |   5 |        9.8 |    0.8 |     8.2% | $0.39 |    $0.07 |     1.8 |
|   3 | codex  |        7 |   2 |       11 |   5 |   2 |       15.2 |    4.2 |    17.0% | $0.45 |    $0.10 |     2.1 |
|   4 | codex  |        8 |   3 |       14 |   7 |   3 |       20.1 |    6.1 |    18.8% | $0.43 |    $0.11 |     2.0 |
|   5 | codex  |        7 |   0 |       14 |   5 |   4 |       16.5 |    2.5 |     9.9% | $0.40 |    $0.14 |     1.7 |
|   6 | codex  |        3 |   3 |       17 |   8 |   4 |       23.7 |    6.7 |    17.1% | $0.44 |    $0.14 |     2.1 |
|   7 | codex  |        3 |   2 |       19 |   9 |   5 |       25.9 |    6.9 |    18.1% | $0.51 |    $0.15 |     2.6 |
|   8 | codex  |        6 |   3 |       22 |   8 |   9 |       25.1 |    3.1 |    12.4% | $0.50 |    $0.15 |     2.6 |
|   9 | codex  |        2 |   0 |       22 |   8 |   7 |       26.1 |    4.1 |    12.9% | $0.38 |    $0.17 |     1.7 |
|  10 | codex  |        3 |   0 |       22 |   8 |   5 |       27.8 |    5.8 |    12.8% | $0.40 |    $0.19 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        8 |        9.2 |    1.2 |    13.5% |       – |
| all sources | Chao2     |        10 |       22 |       10.0 |    5.8 |    12.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                         | where                                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Recolor attempts to edit locked boxes                                          | apps/guide-stoat/src/steps/20-schemas/edits.ts:48 (recolor)                |     1 |     5 | medium   |
| D2  | The Start color slider attempts writes after Start is locked                   | apps/guide-stoat/src/steps/20-schemas/edits.ts:68 (setBoxColor)            |     1 |     5 | medium   |
| D3  | Add box remains available on a locked boxes layer                              | apps/guide-stoat/src/steps/20-schemas/edits.ts:30 (addBox)                 |     1 |     5 | medium   |
| D4  | A slow file read can overwrite a later Open                                    | apps/guide-stoat/src/steps/20-schemas/file.ts:29 (openFromFile)            |     1 |     2 | medium   |
| D5  | Hidden boxes can capture connection snaps                                      | apps/guide-stoat/src/steps/20-schemas/centers.ts:17 (BOX_CENTERS.collect)  |     1 |     5 | medium   |
| D6  | Canceling the Start color drag can replace its gradient                        | apps/guide-stoat/src/steps/20-schemas/edits.ts:68 (setBoxColor)            |     1 |     1 | medium   |
| D7  | A non-box hit can mask a box under the connection endpoint                     | apps/guide-stoat/src/steps/20-schemas/connect.ts:50 (boxAt)                |     1 |     2 | medium   |
| D8  | Shift has no effect during a connection drag                                   | apps/guide-stoat/src/steps/20-schemas/connect.ts:56 (connectAction)        |     2 |     2 | low      |
| D9  | Rounded boxes can be picked through their empty corners                        | apps/guide-stoat/src/steps/20-schemas/drawBox.ts:50 (BOX_PAINTER)          |     2 |     2 | low      |
| D10 | Open installs documents outside the schema the editor can render               | apps/guide-stoat/src/steps/20-schemas/file.ts:29 (openFromFile)            |     3 |     3 | medium   |
| D11 | A locked box can advertise a connector snap that cannot commit                 | apps/guide-stoat/src/steps/20-schemas/centers.ts:16 (BOX_CENTERS.collect)  |     3 |     1 | low      |
| D12 | A guide can pull the connection endpoint off the box under the release pointer | apps/guide-stoat/src/steps/20-schemas/connect.ts:74 (connectAction)        |     4 |     1 | medium   |
| D13 | Resizing a box leaves its label centered in the old rectangle                  | apps/guide-stoat/src/steps/20-schemas/drawBox.ts:71 (LABEL_PAINTER)        |     4 |     1 | medium   |
| D14 | Modified clicks on a connection handle have no binding to absorb them          | apps/guide-stoat/src/steps/20-schemas/connect.ts:108 (connectContribution) |     4 |     1 | low      |
| D15 | A Shift-constrained connection can commit a line at an unconstrained angle     | apps/guide-stoat/src/steps/20-schemas/connect.ts:84 (connectAction.onEnd)  |     6 |     4 | medium   |
| D16 | The sidebar fit budgets one pixel less than the resize seam occupies           | apps/guide-stoat/src/steps/20-schemas/sideFit.ts:7 (useSideFit)            |     6 |     4 | low      |
| D17 | Connecting boxes with the same center creates an invisible link                | apps/guide-stoat/src/steps/20-schemas/connect.ts:21 (addLink)              |     6 |     2 | low      |
| D18 | A connection drag can commit after its source box has been removed             | apps/guide-stoat/src/steps/20-schemas/connect.ts:79 (connectAction)        |     7 |     3 | medium   |
| D19 | A connection starts from a stale center when its source moves mid-drag         | apps/guide-stoat/src/steps/20-schemas/connect.ts:48 (connectAction)        |     7 |     3 | medium   |
| D20 | A guide can redirect a connection drop from one box to its neighbor            | apps/guide-stoat/src/steps/20-schemas/connect.ts:83 (connectAction)        |     8 |     1 | medium   |
| D21 | A scrollbar gutter change can leave the overview wider than its sidebar        | apps/guide-stoat/src/steps/20-schemas/sideFit.ts:32 (useSideFit)           |     8 |     1 | low      |
| D22 | A resize in progress can save the stacked layout's forced width                | apps/guide-stoat/src/steps/20-schemas/sideFit.ts:37 (useSideFit)           |     8 |     1 | low      |
