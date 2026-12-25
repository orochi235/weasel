# labkit.specimen: saturation

Repeated blind reviews of the area `labkit.specimen` (18 files, 1060 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.12. `skulkr scour report labkit.specimen` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.15 |     0.1 |
|   3 | codex  |        8 |   7 |        9 |   8 |   1 |       18.3 |    9.3 |    71.1% | $0.43 |    $0.08 |     1.9 |
|   4 | codex  |        7 |   3 |       12 |   8 |   3 |       20.0 |    8.0 |    37.6% | $0.29 |    $0.09 |     1.2 |
|   5 | codex  |        4 |   1 |       13 |   7 |   5 |       16.9 |    3.9 |    24.6% | $0.27 |    $0.10 |     1.0 |
|   6 | codex  |       10 |   4 |       17 |   9 |   4 |       25.4 |    8.4 |    24.7% | $0.33 |    $0.10 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       22.4 |    6.4 |    21.3% |       – |
| all sources | Chao2     |         6 |       17 |        6.0 |    8.4 |    24.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                                         | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | JobProgress specimen's Cancel button is enabled but does nothing; the job stays running and its state never changes                | packages/labkit/src/specimen/LabChrome.tsx:28                                 |     1 |     1 | low      |
| D2  | The specimen grid's fixed 260px minimum track overflows hosts narrower than it, causing a horizontal scrollbar or clipped controls | packages/labkit/src/specimen/Specimen.less:31                                 |     2 |     5 | medium   |
| D3  | Repeated Toast presses build a backlog of identical sticky notifications                                                           | packages/labkit/src/specimen/OverlaysAndFeedback.tsx:55 (OverlaysAndFeedback) |     3 |     3 | low      |
| D4  | The Add trial menu discards both choices, so picking either item does nothing                                                      | packages/labkit/src/specimen/ButtonsAndToggles.tsx:106 (ButtonsAndToggles)    |     3 |     2 | low      |
| D5  | The Shapes disclosure expands without revealing a section                                                                          | packages/labkit/src/specimen/ButtonsAndToggles.tsx:112 (ButtonsAndToggles)    |     3 |     2 | low      |
| D6  | Both keyboard-focusable curve editors lack accessible names                                                                        | packages/labkit/src/specimen/EditorsAndPlots.tsx:66 (EditorsAndPlots)         |     3 |     3 | medium   |
| D7  | The BandEditor announces different names from the labels it displays                                                               | packages/labkit/src/specimen/EditorsAndPlots.tsx:100 (EditorsAndPlots)        |     3 |     1 | medium   |
| D8  | The tool palette advertises shortcuts that do not select its tools                                                                 | packages/labkit/src/specimen/ToolChrome.tsx:23 (ToolChrome)                   |     3 |     3 | low      |
| D9  | Canceling or restarting the specimen job drops keyboard focus                                                                      | packages/labkit/src/specimen/LabChrome.tsx:56 (LabChrome)                     |     3 |     2 | low      |
| D10 | Hiding the sidebar panel removes keyboard focus                                                                                    | packages/labkit/src/specimen/PanelsAndRows.tsx:36 (PanelsAndRows)             |     4 |     1 | low      |
| D11 | The resize handle moves against the pointer in RTL                                                                                 | packages/labkit/src/specimen/ToolChrome.tsx:47 (ToolChrome)                   |     4 |     2 | medium   |
| D12 | The specimen's portal marker loses to an enclosing portal provider                                                                 | packages/labkit/src/specimen/Specimen.tsx:20 (Specimen)                       |     4 |     1 | medium   |
| D13 | Range and Pair slider thumbs share indistinguishable accessible names                                                              | packages/labkit/src/specimen/SliderCells.tsx:10 (SliderCells)                 |     5 |     1 | low      |
| D14 | The history buttons never undo or redo a specimen change                                                                           | packages/labkit/src/specimen/ButtonsAndToggles.tsx:96 (ButtonsAndToggles)     |     6 |     1 | low      |
| D15 | Bold and Italic in the ToolOptionsBar have no interaction                                                                          | packages/labkit/src/specimen/ToolChrome.tsx:32 (ToolChrome)                   |     6 |     1 | low      |
| D16 | The mixed checkbox stays visually mixed after activation                                                                           | packages/labkit/src/specimen/ButtonsAndToggles.tsx:59 (ButtonsAndToggles)     |     6 |     1 | low      |
| D17 | The lab toolbar's enabled Undo and Save controls do nothing                                                                        | packages/labkit/src/specimen/LabChrome.tsx:46 (LabChrome)                     |     6 |     1 | low      |
