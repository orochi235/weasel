# apps.guide-stoat.src.steps.40-export_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.40-export_1` (8 files, 905 lines) at the frozen commit
`afb20b7ad6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.45, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.45. `skulkr scour report apps.guide-stoat.src.steps.40-export_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        6 |   6 |   0 |          – |      – |        – | $0.27 |    $0.04 |     2.0 |
|   2 | codex  |        4 |   1 |        7 |   4 |   3 |        8.3 |    1.3 |    16.0% | $0.34 |    $0.09 |     1.2 |
|   3 | codex  |        5 |   2 |        9 |   6 |   0 |       19.0 |   10.0 |    33.3% | $0.45 |    $0.12 |     2.0 |
|   4 | codex  |        4 |   0 |        9 |   5 |   1 |       12.8 |    3.8 |    23.2% | $0.30 |    $0.15 |     1.2 |
|   5 | codex  |        6 |   2 |       11 |   7 |   0 |       27.8 |   16.8 |    26.9% | $0.42 |    $0.16 |     1.7 |
|   6 | codex  |       15 |  15 |       26 |  22 |   0 |      218.5 |  192.5 |    55.4% | $0.53 |    $0.09 |     2.9 |
|   7 | codex  |       11 |   2 |       28 |  16 |   8 |       41.7 |   13.7 |    28.0% | $0.61 |    $0.10 |     3.1 |
|   8 | codex  |        6 |   0 |       28 |  15 |   4 |       52.6 |   24.6 |    25.3% | $0.45 |    $0.12 |     2.0 |
|   9 | codex  |        7 |   1 |       29 |  15 |   5 |       49.0 |   20.0 |    22.3% | $0.62 |    $0.14 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       18 |       22.8 |    4.8 |    14.9% |       – |
| all sources | Chao2     |         9 |       29 |        9.0 |   20.0 |    22.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                        | where                                                                        | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Grid spacing documentation promises relative CSS units the field rejects                      | apps/guide-stoat/src/steps/40-export/GridField.tsx:4 (SPACING_DISPLAY)       |     1 |     1 | low      |
| D2  | The frame readout counts nodes before final draw-command culling                              | apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:25 (FrameReadout)      |     1 |     3 | low      |
| D3  | Ending a second touch hides the ghost of a stencil still being carried                        | apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:84 (press)           |     1 |     5 | low      |
| D4  | An Escape-canceled stencil drag can still insert through the row's click handler              | apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:100 (press)          |     1 |     5 | medium   |
| D5  | Shift-arrow moves focus without extending the Boxes selection                                 | apps/guide-stoat/src/steps/40-export/SelectionList.tsx:64 (SelectionList)    |     1 |     1 | low      |
| D6  | Long box or group names hide the row's page name                                              | apps/guide-stoat/src/steps/40-export/Stoat.css:166 (.stoat-list-row)         |     1 |     4 | medium   |
| D7  | Resizing the sidebar to its supported minimum clips the overview                              | apps/guide-stoat/src/steps/40-export/Stoat.css:72 (.stoat-side)              |     1 |     1 | low      |
| D8  | New document keeps the previous document's last history step on screen                        | apps/guide-stoat/src/steps/40-export/HistoryPanel.tsx:17 (HistoryPanel)      |     2 |     3 | low      |
| D9  | Clearing history renders an empty entry label                                                 | apps/guide-stoat/src/steps/40-export/HistoryPanel.tsx:10 (describe)          |     3 |     1 | low      |
| D10 | Switching canvas scopes skips dispatches at the handoff                                       | apps/guide-stoat/src/steps/40-export/DispatchLog.tsx:79 (DispatchLog)        |     3 |     1 | medium   |
| D11 | The frame readout can miss the frame that enabled it                                          | apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:25 (FrameReadout)      |     5 |     1 | low      |
| D12 | The stencil palette moves focus opposite the arrow in RTL                                     | apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:19 (KEYS)            |     5 |     1 | low      |
| D13 | Canceling a stencil drag with Escape leaves a pointer session after palette teardown          | apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:117 (StencilPalette) |     6 |     4 | low      |
| D14 | Frame readout keeps displaying the previous canvas's count when its canvas is removed         | apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:23 (FrameReadout)      |     6 |     4 | low      |
| D15 | Drawing in an entered group inserts the box on the page outside the group                     | apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:38 (BoxInsert)            |     6 |     4 | medium   |
| D16 | Locking the boxes layer does not gate all insert paths                                        | apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:29 (BoxInsert)            |     6 |     2 | medium   |
| D17 | Pasteboard image drops can disappear from the Boxes list                                      | apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:30 (BoxInsert)            |     6 |     2 | medium   |
| D18 | Box insertion turns explicit None paints into preference colors                               | apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:43 (BoxInsert)            |     6 |     2 | low      |
| D19 | Box insertion drops the minimum size used to draw the box                                     | apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:41 (BoxInsert)            |     6 |     1 | low      |
| D20 | The color slider announces the old swatch during preview                                      | apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx:31 (BoxColorSlider)  |     6 |     4 | medium   |
| D21 | Holding Enter or Space on a stencil inserts a box on every repeat                             | apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:76 (StencilPalette)  |     6 |     1 | medium   |
| D22 | A stencil drag canceled by window blur can still insert through click                         | apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:116 (StencilPalette) |     6 |     1 | low      |
| D23 | Resizing the sidebar moves the seam against the pointer in RTL                                | apps/guide-stoat/src/steps/40-export/Panels.tsx:42 (Panels)                  |     6 |     2 | medium   |
| D24 | A narrow frame pushes the sidebar and resize seam beyond the workspace                        | apps/guide-stoat/src/steps/40-export/Stoat.css:65 (.stoat-body)              |     6 |     1 | medium   |
| D25 | Group names in the Boxes list include raw IDs of connections                                  | apps/guide-stoat/src/steps/40-export/SelectionList.tsx:33 (nameOf)           |     6 |     2 | low      |
| D26 | Long page titles can hide both the box name and the page name in a row                        | apps/guide-stoat/src/steps/40-export/Stoat.css:186 (.stoat-list-page)        |     6 |     4 | low      |
| D27 | The color slider gives a translucent swatch the same value text as an opaque swatch           | apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx:13 (boxColorOf)      |     6 |     1 | low      |
| D28 | Changing the Start box's color with the color slider resets its fill opacity                  | apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx:43 (BoxColorSlider)  |     7 |     1 | medium   |
| D29 | Switching from Shift-click to Shift-arrow in the Boxes list moves the range anchor            | apps/guide-stoat/src/steps/40-export/SelectionList.tsx:79 (SelectionList)    |     7 |     1 | medium   |
| D30 | A locked endpoint blocks Shift-click ranges in the Boxes list that keyboard ranges can select | apps/guide-stoat/src/steps/40-export/SelectionList.tsx:81 (SelectionList)    |     9 |     1 | low      |
