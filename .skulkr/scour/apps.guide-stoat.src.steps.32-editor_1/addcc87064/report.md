# apps.guide-stoat.src.steps.32-editor_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.32-editor_1` (10 files, 825 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.91). The next defect should cost about $0.29. `skulkr scour report apps.guide-stoat.src.steps.32-editor_1` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        7 |        7.8 |    0.8 |     7.1% |       – |
| all sources | Chao2     |         4 |        7 |        4.0 |    0.8 |     7.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                   | where                                                                        | first | codex | severity |
|-----|--------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Drawing a box ignores the group the canvas has entered                   | apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx:31 (BoxInsert)            |     1 |     1 | medium   |
| D2  | Long box and group names push the page name out of the Boxes list        | apps/guide-stoat/src/steps/32-editor/Stoat.css:180 (stoat-list-row)          |     1 |     4 | medium   |
| D3  | Canceling a stencil drag can still insert a stencil                      | apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:100 (StencilPalette) |     1 |     4 | medium   |
| D4  | The dispatch log shows records from the previously active canvas         | apps/guide-stoat/src/steps/32-editor/DispatchLog.tsx:73 (DispatchLog)        |     1 |     1 | low      |
| D5  | Releasing a second touch removes the first touch's stencil preview       | apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:86 (StencilPalette)  |     2 |     3 | low      |
| D6  | The dispatch log misses inputs made while switching canvases             | apps/guide-stoat/src/steps/32-editor/DispatchLog.tsx:79 (DispatchLog)        |     2 |     2 | medium   |
| D7  | Grid spacing rejects relative CSS units advertised by the source example | apps/guide-stoat/src/steps/32-editor/GridField.tsx:7 (SPACING_DISPLAY)       |     3 |     2 | low      |
