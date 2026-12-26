# apps.guide-stoat.src.steps.47-diagram_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.47-diagram_1` (12 files, 1229 lines) at the frozen commit
`dc9b47f41c`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D11 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.35. `skulkr scour report apps.guide-stoat.src.steps.47-diagram_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.58 |    $0.08 |     2.6 |
|   2 | codex  |        7 |   3 |       10 |   6 |   4 |       12.3 |    2.3 |    18.4% | $0.73 |    $0.13 |     3.7 |
|   3 | codex  |        8 |   3 |       13 |   7 |   3 |       18.4 |    5.4 |    22.3% | $0.79 |    $0.16 |     3.5 |
|   4 | codex  |        9 |   3 |       16 |   8 |   3 |       24.0 |    8.0 |    20.6% | $0.74 |    $0.18 |     3.4 |
|   5 | codex  |        4 |   0 |       16 |   8 |   3 |       24.5 |    8.5 |    19.2% | $0.56 |    $0.21 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        10 |       26 |       41.2 |   15.2 |    22.2% |       – |
| all sources | Chao2     |        10 |       26 |        5.0 |   15.2 |    22.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                   | where                                                                         | first | codex | severity |
|-----|--------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The overview bypasses the main canvas's minimum resize dimensions        | apps/guide-stoat/src/steps/47-diagram/Stoat.tsx:320 (StoatEditor)             |     – |     0 | medium   |
| D2  | Releasing one stencil drag hides a second active drag's ghost            | apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:84 (StencilPalette)  |     – |     0 | low      |
| D3  | Auto layout validates moves that locks prevent it from applying          | apps/guide-stoat/src/steps/47-diagram/autoLayout.ts:39 (autoLayout)           |     – |     0 | medium   |
| D4  | The overview crops the large document to part of one page                | apps/guide-stoat/src/steps/47-diagram/Stoat.tsx:227 (StoatEditor)             |     – |     0 | medium   |
| D5  | Drawing a box ignores the group the canvas has entered                   | apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:30 (BoxInsert)            |     – |     0 | medium   |
| D6  | History's last-step readout survives document replacement                | apps/guide-stoat/src/steps/47-diagram/HistoryPanel.tsx:15 (HistoryPanel)      |     – |     0 | low      |
| D7  | Canceling a stencil carry can still insert a stencil                     | apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:100 (StencilPalette) |     – |     0 | medium   |
| D8  | A drawn box keeps its original label bounds after resizing               | apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:53 (BoxInsert)            |     – |     0 | medium   |
| D9  | Resizing the sidebar can put its controls outside the workspace          | apps/guide-stoat/src/steps/47-diagram/Stoat.css:65 (.stoat-body)              |     – |     0 | medium   |
| D10 | A mixed paste omission gives one reason for every omitted node           | apps/guide-stoat/src/steps/47-diagram/clipboard.ts:18 (omissionNote)          |     – |     0 | low      |
| D11 | Replaying a box insert can put it in a different container               | apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:44 (BoxInsert)            |     1 |     5 | medium   |
| D12 | Stencil arrow navigation is reversed in right-to-left layouts            | apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:70 (StencilPalette)  |     1 |     4 | low      |
| D13 | A straight box drag can insert an invisible box                          | apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:35 (BoxInsert)            |     1 |     4 | medium   |
| D14 | Auto layout tests lane overlap against an unrotated rectangle            | apps/guide-stoat/src/steps/47-diagram/autoLayout.ts:68 (autoLayout)           |     1 |     4 | medium   |
| D15 | The overview overflows the sidebar on narrow stacked layouts             | apps/guide-stoat/src/steps/47-diagram/Stoat.tsx:328 (StoatEditor)             |     1 |     2 | low      |
| D16 | A Style edit can outlive the selection it represents                     | apps/guide-stoat/src/steps/47-diagram/StylePanel.tsx:24 (PaintRow)            |     1 |     1 | medium   |
| D17 | The chart insertion helper throws for a locked destination               | apps/guide-stoat/src/steps/47-diagram/chart.ts:81 (addChart)                  |     1 |     1 | low      |
| D18 | The release listener installed after Escape outlives the stencil palette | apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:115 (press onCancel) |     2 |     4 | low      |
| D19 | A long box name pushes the page name out of its list row                 | apps/guide-stoat/src/steps/47-diagram/Stoat.css:195 (.stoat-list-row)         |     2 |     1 | low      |
| D20 | The docked workspace overflows the bottom toolbars in short, wide frames | apps/guide-stoat/src/steps/47-diagram/Stoat.css:68 (.stoat-body)              |     2 |     1 | medium   |
| D21 | A narrow workspace clips the Last Operation controls                     | apps/guide-stoat/src/steps/47-diagram/Stoat.css:188 (.stoat-last-operation)   |     3 |     1 | medium   |
| D22 | Changing Start's swatch erases its fill opacity                          | apps/guide-stoat/src/steps/47-diagram/BoxColorSlider.tsx:35 (BoxColorSlider)  |     3 |     2 | medium   |
| D23 | A route-only Auto layout reports that the page was already laid out      | apps/guide-stoat/src/steps/47-diagram/autoLayout.ts:80 (autoLayout)           |     3 |     2 | low      |
| D24 | Box insertion paints a fill or stroke explicitly set to None             | apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:49 (BoxInsert)            |     4 |     1 | low      |
| D25 | The color slider announces the original swatch throughout a drag         | apps/guide-stoat/src/steps/47-diagram/BoxColorSlider.tsx:25 (BoxColorSlider)  |     4 |     1 | low      |
| D26 | Add chart accepts a hidden page as its destination                       | apps/guide-stoat/src/steps/47-diagram/chart.ts:57 (canAddChart)               |     4 |     1 | low      |
