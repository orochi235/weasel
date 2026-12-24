# apps.guide-stoat.src.steps.40-export_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.40-export_1` (13 files, 905 lines) at the frozen commit
`afb20b7ad6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.26. `skulkr scour report apps.guide-stoat.src.steps.40-export_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.27 |    $0.04 |     2.0 |
|   2 | codex  |        4 |   1 |        8 |   5 |   3 |       10.1 |    2.1 |    20.7% | $0.34 |    $0.08 |     1.2 |
|   3 | codex  |        5 |   2 |       10 |   7 |   0 |       24.0 |   14.0 |    37.5% | $0.45 |    $0.11 |     2.0 |
|   4 | codex  |        4 |   0 |       10 |   6 |   1 |       15.6 |    5.6 |    27.0% | $0.30 |    $0.14 |     1.2 |
|   5 | codex  |        6 |   2 |       12 |   7 |   1 |       20.4 |    8.4 |    25.1% | $0.42 |    $0.15 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       20.4 |    8.4 |    25.1% |       – |
| all sources | Chao2     |         5 |       12 |        5.0 |    8.4 |    25.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                           | where                                                                     | first | codex | severity |
|-----|----------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Grid spacing documentation promises relative CSS units the field rejects         | apps/guide-stoat/src/steps/40-export/GridField.tsx:4 (SPACING_DISPLAY)    |     1 |     1 | low      |
| D2  | The frame readout counts nodes before final draw-command culling                 | apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:25 (FrameReadout)   |     1 |     2 | low      |
| D3  | Ending a second touch hides the ghost of a stencil still being carried           | apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:84 (press)        |     1 |     5 | low      |
| D4  | An Escape-canceled stencil drag can still insert through the row's click handler | apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:100 (press)       |     1 |     5 | medium   |
| D5  | Shift-arrow moves focus without extending the Boxes selection                    | apps/guide-stoat/src/steps/40-export/SelectionList.tsx:64 (SelectionList) |     1 |     1 | low      |
| D6  | Long box or group names hide the row's page name                                 | apps/guide-stoat/src/steps/40-export/Stoat.css:166 (.stoat-list-row)      |     1 |     4 | medium   |
| D7  | Resizing the sidebar to its supported minimum clips the overview                 | apps/guide-stoat/src/steps/40-export/Stoat.css:72 (.stoat-side)           |     1 |     1 | low      |
| D8  | New document keeps the previous document's last history step on screen           | apps/guide-stoat/src/steps/40-export/HistoryPanel.tsx:17 (HistoryPanel)   |     2 |     3 | low      |
| D9  | Clearing history renders an empty entry label                                    | apps/guide-stoat/src/steps/40-export/HistoryPanel.tsx:10 (describe)       |     3 |     1 | low      |
| D10 | Switching canvas scopes skips dispatches at the handoff                          | apps/guide-stoat/src/steps/40-export/DispatchLog.tsx:79 (DispatchLog)     |     3 |     1 | medium   |
| D11 | The frame readout can miss the frame that enabled it                             | apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:25 (FrameReadout)   |     5 |     1 | low      |
| D12 | The stencil palette moves focus opposite the arrow in RTL                        | apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:19 (KEYS)         |     5 |     1 | low      |
