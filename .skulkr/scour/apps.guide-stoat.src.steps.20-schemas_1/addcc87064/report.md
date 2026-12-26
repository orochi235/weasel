# apps.guide-stoat.src.steps.20-schemas_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.20-schemas_1` (6 files, 806 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D14 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report apps.guide-stoat.src.steps.20-schemas_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.25 |    $0.05 |     1.5 |
|   2 | codex  |        6 |   3 |        8 |   5 |   3 |       10.1 |    2.1 |    20.7% | $0.37 |    $0.08 |     1.5 |
|   3 | codex  |        5 |   1 |        9 |   5 |   1 |       12.3 |    3.3 |    26.0% | $0.36 |    $0.11 |     1.5 |
|   4 | codex  |        6 |   2 |       11 |   5 |   3 |       14.1 |    3.1 |    16.2% | $0.36 |    $0.12 |     1.4 |
|   5 | codex  |        5 |   1 |       12 |   6 |   2 |       19.2 |    7.2 |    19.0% | $0.43 |    $0.15 |     1.8 |
|   6 | codex  |        4 |   4 |       16 |  10 |   2 |       36.8 |   20.8 |    29.9% | $0.42 |    $0.14 |     1.9 |
|   7 | codex  |        4 |   2 |       18 |  10 |   4 |       28.7 |   10.7 |    25.2% | $0.60 |    $0.16 |     2.9 |
|   8 | codex  |        7 |   4 |       22 |  13 |   3 |       46.6 |   24.6 |    29.0% | $0.49 |    $0.15 |     2.7 |
|   9 | codex  |        5 |   2 |       24 |  14 |   3 |       53.0 |   29.0 |    28.3% | $0.62 |    $0.16 |     3.0 |
|  10 | codex  |        6 |   2 |       26 |  14 |   5 |       43.6 |   17.6 |    24.5% | $0.44 |    $0.17 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       23.1 |    8.1 |    28.3% |       – |
| all sources | Chao2     |        10 |       26 |       10.0 |   17.6 |    24.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                      | where                                                                   | first | codex | severity |
|-----|-----------------------------------------------------------------------------|-------------------------------------------------------------------------|------:|------:|----------|
| D1  | The dispatch log skips the wheel event that switches canvases               | apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:79 (DispatchLog)  |     1 |     4 | medium   |
| D2  | Start's color slider reports blue for fills outside its palette             | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:223 (StoatEditor)       |     1 |     5 | medium   |
| D3  | Overview resizing bypasses the main canvas's box size limits                | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:273 (StoatEditor)       |     1 |     5 | medium   |
| D4  | Fractional major-line counts put accents between grid lines                 | apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx:22 (AccentField)     |     1 |     1 | low      |
| D5  | The dispatch log collapses to zero height in a short window                 | apps/guide-stoat/src/steps/20-schemas/Stoat.css:93 (.stoat-dispatches)  |     1 |     3 | medium   |
| D6  | Canceling the color slider can permanently replace Start's gradient         | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:224 (StoatEditor)       |     2 |     2 | medium   |
| D7  | The Start color slider remains enabled after Start is deleted               | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:220 (StoatEditor)       |     2 |     2 | low      |
| D8  | The grid spacing example promises CSS units the field cannot read           | apps/guide-stoat/src/steps/20-schemas/GridField.tsx:4 (SPACING_DISPLAY) |     2 |     1 | low      |
| D9  | Sidebar resizing can push controls outside the frame                        | apps/guide-stoat/src/steps/20-schemas/Stoat.css:57 (.stoat-side)        |     3 |     1 | medium   |
| D10 | The panel layout overflows ordinary narrow viewports                        | apps/guide-stoat/src/steps/20-schemas/Stoat.css:49 (.stoat-body)        |     4 |     1 | medium   |
| D11 | Start's color slider attempts to update a locked node                       | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:224 (StoatEditor)       |     4 |     1 | medium   |
| D12 | Resizing a box leaves its label centered in the old rectangle               | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:95 (label)              |     5 |     3 | medium   |
| D13 | Grid spacing documentation promises CSS units the field does not support    | apps/guide-stoat/src/steps/30-kit/GridField.tsx:4 (GridField)           |     – |     0 | low      |
| D14 | The dispatch log drops Escape when it closes Arrange                        | apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:96 (DispatchLog)  |     6 |     5 | medium   |
| D15 | Box insertion ignores its declared label option                             | apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:35 (BoxInsert)      |     6 |     4 | low      |
| D16 | Turning off box snapping also removes Alt-hover distance measurements       | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:142 (StoatEditor)       |     6 |     2 | medium   |
| D17 | The overview overflows its panel in narrow stacked frames                   | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:272 (StoatEditor)       |     6 |     1 | low      |
| D18 | Drawing inside an entered group inserts the box at the scene root           | apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:37 (BoxInsert)      |     7 |     2 | medium   |
| D19 | Dispatch log leaves the Space key blank                                     | apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:13 (inputOf)      |     7 |     1 | low      |
| D20 | The grid snaps boxes to lines it does not draw                              | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:143 (StoatEditor)       |     8 |     2 | medium   |
| D21 | Dispatch records can grow the entire editor instead of scrolling in the log | apps/guide-stoat/src/steps/20-schemas/Stoat.css:57 (.stoat-body)        |     8 |     1 | low      |
| D22 | Box insertion loses the minimum size before subsequent resizes              | apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:29 (BoxInsert)      |     8 |     1 | low      |
| D23 | Box insertion ignores an explicit stroke width                              | apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:32 (BoxInsert)      |     8 |     1 | low      |
| D24 | The major-line control can display a count different from the grid's        | apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx:22 (AccentField)     |     9 |     1 | low      |
| D25 | The dispatch log can be unreachable for keyboard scrolling                  | apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:106 (DispatchLog) |     9 |     1 | low      |
| D26 | Drawing on the locked boxes layer throws on release                         | apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:36 (BoxInsert)      |    10 |     1 | medium   |
| D27 | Re-entering the displayed grid spacing can change the saved spacing         | apps/guide-stoat/src/steps/20-schemas/GridField.tsx:7 (SPACING_DISPLAY) |    10 |     1 | low      |
