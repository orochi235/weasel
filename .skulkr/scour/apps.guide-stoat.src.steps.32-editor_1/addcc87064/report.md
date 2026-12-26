# apps.guide-stoat.src.steps.32-editor_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.32-editor_1` (5 files, 825 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr scour report apps.guide-stoat.src.steps.32-editor_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.18 |    $0.04 |     1.4 |
|   2 | codex  |        4 |   2 |        6 |   4 |   2 |        8.0 |    2.0 |    25.0% | $0.38 |    $0.09 |     1.6 |
|   3 | codex  |        4 |   1 |        7 |   4 |   1 |        9.0 |    2.0 |    26.7% | $0.33 |    $0.13 |     1.3 |
|   4 | codex  |        5 |   0 |        7 |   2 |   2 |        7.8 |    0.8 |     7.1% | $0.35 |    $0.18 |     1.6 |
|   5 | codex  |        5 |   5 |       12 |   7 |   2 |       21.8 |    9.8 |    27.8% | $0.60 |    $0.15 |     3.2 |
|   6 | codex  |        6 |   3 |       15 |   7 |   5 |       19.1 |    4.1 |    19.4% | $0.52 |    $0.16 |     2.8 |
|   7 | codex  |        7 |   3 |       18 |   9 |   3 |       29.6 |   11.6 |    23.1% | $0.50 |    $0.16 |     3.2 |
|   8 | codex  |        4 |   1 |       19 |  10 |   3 |       33.6 |   14.6 |    23.6% | $0.49 |    $0.18 |     2.8 |
|   9 | codex  |        5 |   1 |       20 |  10 |   4 |       31.1 |   11.1 |    20.7% | $0.47 |    $0.19 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       25.8 |   12.8 |    26.3% |       – |
| all sources | Chao2     |         9 |       20 |        9.0 |   11.1 |    20.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                             | where                                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Drawing a box ignores the group the canvas has entered                             | apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx:31 (BoxInsert)            |     1 |     1 | medium   |
| D2  | Long box and group names push the page name out of the Boxes list                  | apps/guide-stoat/src/steps/32-editor/Stoat.css:180 (stoat-list-row)          |     1 |     4 | medium   |
| D3  | Canceling a stencil drag can still insert a stencil                                | apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:100 (StencilPalette) |     1 |     4 | medium   |
| D4  | The dispatch log shows records from the previously active canvas                   | apps/guide-stoat/src/steps/32-editor/DispatchLog.tsx:73 (DispatchLog)        |     1 |     1 | low      |
| D5  | Releasing a second touch removes the first touch's stencil preview                 | apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:86 (StencilPalette)  |     2 |     3 | low      |
| D6  | The dispatch log misses inputs made while switching canvases                       | apps/guide-stoat/src/steps/32-editor/DispatchLog.tsx:79 (DispatchLog)        |     2 |     2 | medium   |
| D7  | Grid spacing rejects relative CSS units advertised by the source example           | apps/guide-stoat/src/steps/32-editor/GridField.tsx:7 (SPACING_DISPLAY)       |     3 |     2 | low      |
| D8  | Unmounting the stencil palette after Escape leaves a pointer session registered    | apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:112 (StencilPalette) |     5 |     5 | low      |
| D9  | Hiding the boxes layer lets stencil insertion silently create invisible boxes      | apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx:55 (BoxInsert)            |     5 |     1 | medium   |
| D10 | Releasing one stencil pointer can swallow another pointer's tap                    | apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:105 (StencilPalette) |     5 |     5 | low      |
| D11 | The resize handle lets the sidebar get narrower than its overview                  | apps/guide-stoat/src/steps/32-editor/Panels.tsx:39 (Panels)                  |     5 |     5 | medium   |
| D12 | The editor's sidebar sits offscreen in narrow frames                               | apps/guide-stoat/src/steps/32-editor/Stoat.css:65 (.stoat-body)              |     5 |     1 | medium   |
| D13 | The stencil palette reverses physical arrow navigation in RTL                      | apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:67 (StencilPalette)  |     6 |     1 | low      |
| D14 | A box insert paints explicit no-fill and no-stroke requests with preference colors | apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx:48 (BoxInsert)            |     6 |     2 | medium   |
| D15 | Releasing just outside a stencil still inserts it                                  | apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:94 (StencilPalette)  |     6 |     1 | low      |
| D16 | An unmatched key blocks the next valid stencil search                              | apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:75 (onKeyDown)       |     7 |     2 | medium   |
| D17 | The stencil grid exposes different rows from the ones its arrow keys navigate      | apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:122 (StencilPalette) |     7 |     1 | low      |
| D18 | A short workspace lets the canvas overlap the bottom dock                          | apps/guide-stoat/src/steps/32-editor/Stoat.css:103 (.stoat-main)             |     7 |     1 | medium   |
| D19 | Holding Space inserts a box for every keyboard repeat                              | apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:72 (onKeyDown)       |     8 |     1 | medium   |
| D20 | The command palette offers an action that only opens itself                        | apps/guide-stoat/src/steps/32-editor/CommandDialogs.tsx:22 (CommandDialogs)  |     9 |     1 | low      |
