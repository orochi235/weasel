# apps.guide-stoat.src.steps.31-themes_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.31-themes_1` (8 files, 891 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D10 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr scour report apps.guide-stoat.src.steps.31-themes_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.20 |    $0.05 |     1.2 |
|   2 | codex     |        4 |   2 |        6 |   4 |   2 |        8.0 |    2.0 |    25.0% | $0.37 |    $0.09 |     1.7 |
|   3 | codex     |        4 |   2 |        8 |   5 |   2 |       12.2 |    4.2 |    29.8% | $0.37 |    $0.12 |     1.6 |
|   4 | codex     |        4 |   0 |        8 |   3 |   3 |        9.1 |    1.1 |    11.3% | $0.37 |    $0.16 |     1.7 |
|   5 | codex     |        5 |   1 |        9 |   3 |   3 |       10.2 |    1.2 |     9.5% | $0.43 |    $0.19 |     1.9 |
|   6 | carryover |        0 |   0 |        9 |   3 |   3 |       10.3 |    1.3 |    10.2% | $0.00 |    $0.19 |     0.0 |
|   7 | codex     |        5 |   5 |       14 |   8 |   3 |       23.1 |    9.1 |    27.4% | $0.55 |    $0.16 |     2.8 |
|   8 | codex     |        5 |   1 |       15 |   5 |   7 |       16.6 |    1.6 |    11.5% | $0.49 |    $0.19 |     2.3 |
|   9 | codex     |        6 |   3 |       18 |   7 |   6 |       21.6 |    3.6 |    15.6% | $0.50 |    $0.18 |     2.3 |
|  10 | codex     |        6 |   2 |       20 |   7 |   8 |       22.8 |    2.8 |    13.0% | $0.52 |    $0.19 |     2.7 |
|  11 | codex     |        6 |   1 |       21 |   7 |   7 |       24.2 |    3.2 |    11.9% | $0.48 |    $0.20 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| carryover         | Chao2     |         1 |        0 |          – |      – |        – |       – |
| codex             | Chao2     |         5 |       12 |       13.6 |    1.6 |     9.5% |       – |
| all sources       | Chao2     |        11 |       21 |       11.0 |    3.2 |    11.9% |       – |
| codex × carryover | Chapman   |         – |       21 |       21.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                               | where                                                                         | first | codex | carryover | severity |
|-----|--------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | Long box and group names hide their page names                                       | apps/guide-stoat/src/steps/31-themes/Stoat.css:187 (.stoat-list-row)          |     1 |     5 |         0 | medium   |
| D2  | Concurrent stencil carries overwrite and clear each other's ghost                    | apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:84 (StencilPalette)   |     1 |     3 |         0 | low      |
| D3  | Drawing inside an entered group inserts the box outside the group                    | apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx:31 (BoxInsert)             |     1 |     2 |         0 | medium   |
| D4  | Escape can turn a canceled stencil carry into a click insertion                      | apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:100 (StencilPalette)  |     1 |     4 |         0 | medium   |
| D5  | Returning to a canvas can permanently skip its latest dispatch in the log            | apps/guide-stoat/src/steps/31-themes/DispatchLog.tsx:79 (DispatchLog)         |     2 |     2 |         0 | medium   |
| D6  | Page captions can extend from the paper into the workspace                           | apps/guide-stoat/src/steps/31-themes/PageCaption.tsx:11 (PageCaption)         |     2 |     1 |         0 | low      |
| D7  | Dispatch log switches to the active canvas but keeps the previous canvas's rows      | apps/guide-stoat/src/steps/31-themes/DispatchLog.tsx:73 (DispatchLog)         |     3 |     2 |         0 | medium   |
| D8  | Grid field documentation promises CSS units the field cannot parse                   | apps/guide-stoat/src/steps/31-themes/GridField.tsx:4 (SPACING_DISPLAY)        |     3 |     1 |         0 | low      |
| D9  | The minimum sidebar width crops the overview canvas                                  | apps/guide-stoat/src/steps/31-themes/Stoat.css:79 (.stoat-side)               |     5 |     1 |         0 | low      |
| D10 | Escape leaves a stencil pointer session alive after unmount                          | apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:112 (StencilPalette)  |     7 |     5 |         0 | medium   |
| D11 | A secondary stencil drag can swallow a primary tap                                   | apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:105 (StencilPalette)  |     7 |     5 |         0 | medium   |
| D12 | Holding Space inserts a stream of stencils                                           | apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:73 (StencilPalette)   |     7 |     2 |         0 | medium   |
| D13 | The horizontal stencil grid exposes its cells as vertical neighbors                  | apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:121 (StencilPalette)  |     7 |     2 |         0 | low      |
| D14 | The sidebar falls outside the guide frame at widths where the canvas fits            | apps/guide-stoat/src/steps/31-themes/Stoat.css:78 (.stoat-body)               |     7 |     3 |         0 | medium   |
| D15 | Explicit no-paint styles fall back to the box preferences                            | apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx:54 (BoxInsert)             |     8 |     2 |         0 | medium   |
| D16 | The stencil carry captures even a press that leaves the row below the drag threshold | apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:105 (StencilPalette)  |     9 |     2 |         0 | low      |
| D17 | The stencil strip moves focus in the opposite direction in RTL                       | apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:67 (StencilPalette)   |     9 |     3 |         0 | low      |
| D18 | The handle fixture times out when the requested box is already selected              | apps/guide-stoat/src/steps/31-themes/Stoat.fixture.tsx:83 (atHome.showHandle) |     9 |     1 |         0 | low      |
| D19 | Widening the sidebar pushes it out of the chapter's documented frame                 | apps/guide-stoat/src/steps/31-themes/Panels.tsx:34 (Panels)                   |    10 |     1 |         0 | medium   |
| D20 | The sidebar resize direction reverses in a right-to-left frame                       | apps/guide-stoat/src/steps/31-themes/Panels.tsx:39 (Panels)                   |    10 |     1 |         0 | low      |
| D21 | Record and Replay buttons discard their pressed state                                | apps/guide-stoat/src/steps/31-themes/ActionButton.tsx:45 (ActionButton)       |    11 |     1 |         0 | low      |
