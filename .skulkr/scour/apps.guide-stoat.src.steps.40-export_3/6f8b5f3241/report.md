# apps.guide-stoat.src.steps.40-export_3: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.40-export_3` (8 files, 1103 lines) at the frozen commit
`6f8b5f3241`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.49, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.49. `skulkr scour report apps.guide-stoat.src.steps.40-export_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.22 |    $0.04 |     1.2 |
|   2 | codex  |        5 |   3 |        8 |   6 |   2 |       12.5 |    4.5 |    36.0% | $0.34 |    $0.07 |     1.2 |
|   3 | codex  |        4 |   0 |        8 |   3 |   4 |        8.8 |    0.8 |     9.2% | $0.34 |    $0.11 |     1.3 |
|   4 | codex  |        5 |   5 |       13 |   8 |   4 |       19.0 |    6.0 |    31.6% | $0.62 |    $0.12 |     3.1 |
|   5 | codex  |        3 |   1 |       14 |   7 |   6 |       17.3 |    3.3 |    22.3% | $0.49 |    $0.14 |     2.2 |
|   6 | codex  |        3 |   0 |       14 |   6 |   5 |       17.0 |    3.0 |    18.0% | $0.45 |    $0.18 |     2.5 |
|   7 | codex  |        4 |   1 |       15 |   7 |   4 |       20.3 |    5.3 |    20.3% | $0.50 |    $0.20 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        7 |       11.5 |    4.5 |    21.8% |       – |
| all sources | Chao2     |         7 |       15 |        7.0 |    5.3 |    20.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                  | where                                                                                   | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Links point backward while their boxes partially overlap                                | apps/guide-stoat/src/steps/40-export/link.ts:31 (endsOf)                                |     1 |     3 | medium   |
| D2  | The history slider announces a fill the box does not have                               | apps/guide-stoat/src/steps/40-export/toolbars.tsx:90 (HistoryBar)                       |     1 |     1 | medium   |
| D3  | A pending Open can overwrite a newer document                                           | apps/guide-stoat/src/steps/40-export/file.ts:36 (openFromFile)                          |     1 |     2 | medium   |
| D4  | Guides survive document replacement after their undo entries disappear                  | apps/guide-stoat/src/steps/40-export/rulers.ts:13 (useRulers)                           |     1 |     1 | medium   |
| D5  | Canceling a color drag leaves its history entry open                                    | apps/guide-stoat/src/steps/40-export/toolbars.tsx:104 (HistoryBar)                      |     1 |     2 | medium   |
| D6  | Start's color slider stays active when the document has no Start box                    | apps/guide-stoat/src/steps/40-export/toolbars.tsx:99 (HistoryBar)                       |     2 |     2 | low      |
| D7  | Canceling a Start color drag replaces a custom fill with blue instead of restoring it   | apps/guide-stoat/src/steps/40-export/toolbars.tsx:103 (HistoryBar)                      |     2 |     2 | medium   |
| D8  | Connection handles remain available for boxes hidden inside collapsed groups            | apps/guide-stoat/src/steps/40-export/handle.ts:35 (connectAffordance)                   |     2 |     1 | medium   |
| D9  | The built-in large document cannot export to PNG on common GPU configurations           | apps/guide-stoat/src/steps/40-export/exporting.ts:24 (OWN_OPTIONS, used by exportBoxes) |     4 |     3 | medium   |
| D10 | Connector endpoints ignore the transform of a box                                       | apps/guide-stoat/src/steps/40-export/link.ts:34 (edgeToward)                            |     4 |     4 | medium   |
| D11 | A flat box loses its link when the other box is aligned with it                         | apps/guide-stoat/src/steps/40-export/link.ts:17 (shareToOutline)                        |     4 |     1 | low      |
| D12 | A selected connector jumps to its parent's origin when the boxes overlap                | apps/guide-stoat/src/steps/40-export/link.ts:62 (linkPose)                              |     4 |     1 | medium   |
| D13 | A PNG can download under the name of an earlier page revision                           | apps/guide-stoat/src/steps/40-export/exporting.ts:70 (exportBoxes)                      |     4 |     4 | low      |
| D14 | The PDF export menu offers a command that always fails for a pageless document          | apps/guide-stoat/src/steps/40-export/menus.ts:62 (MENUS)                                |     5 |     1 | low      |
| D15 | The connector can disappear while there is still a gap between the painted box outlines | apps/guide-stoat/src/steps/40-export/link.ts:20 (shareToOutline)                        |     7 |     1 | low      |
