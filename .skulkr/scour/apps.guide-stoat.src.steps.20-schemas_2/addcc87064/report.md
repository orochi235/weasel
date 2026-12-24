# apps.guide-stoat.src.steps.20-schemas_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.20-schemas_2` (15 files, 810 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.25. `skulkr scour report apps.guide-stoat.src.steps.20-schemas_2` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       16.5 |    2.5 |     9.9% |       – |
| all sources | Chao2     |         5 |       14 |        5.0 |    2.5 |     9.9% |       – |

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
