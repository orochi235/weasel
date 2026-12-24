# apps.guide-stoat.src.steps.31-themes_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.31-themes_1` (12 files, 891 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.32. `skulkr scour report apps.guide-stoat.src.steps.31-themes_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.20 |    $0.05 |     1.2 |
|   2 | codex  |        4 |   2 |        6 |   4 |   2 |        8.0 |    2.0 |    25.0% | $0.37 |    $0.09 |     1.7 |
|   3 | codex  |        4 |   2 |        8 |   5 |   2 |       12.2 |    4.2 |    29.8% | $0.37 |    $0.12 |     1.6 |
|   4 | codex  |        4 |   0 |        8 |   3 |   3 |        9.1 |    1.1 |    11.3% | $0.37 |    $0.16 |     1.7 |
|   5 | codex  |        5 |   1 |        9 |   3 |   3 |       10.2 |    1.2 |     9.5% | $0.43 |    $0.19 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |       10.2 |    1.2 |     9.5% |       – |
| all sources | Chao2     |         5 |        9 |        5.0 |    1.2 |     9.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                          | where                                                                        | first | codex | severity |
|-----|---------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Long box and group names hide their page names                                  | apps/guide-stoat/src/steps/31-themes/Stoat.css:187 (.stoat-list-row)         |     1 |     5 | medium   |
| D2  | Concurrent stencil carries overwrite and clear each other's ghost               | apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:84 (StencilPalette)  |     1 |     3 | low      |
| D3  | Drawing inside an entered group inserts the box outside the group               | apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx:31 (BoxInsert)            |     1 |     2 | medium   |
| D4  | Escape can turn a canceled stencil carry into a click insertion                 | apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:100 (StencilPalette) |     1 |     4 | medium   |
| D5  | Returning to a canvas can permanently skip its latest dispatch in the log       | apps/guide-stoat/src/steps/31-themes/DispatchLog.tsx:79 (DispatchLog)        |     2 |     2 | medium   |
| D6  | Page captions can extend from the paper into the workspace                      | apps/guide-stoat/src/steps/31-themes/PageCaption.tsx:11 (PageCaption)        |     2 |     1 | low      |
| D7  | Dispatch log switches to the active canvas but keeps the previous canvas's rows | apps/guide-stoat/src/steps/31-themes/DispatchLog.tsx:73 (DispatchLog)        |     3 |     2 | medium   |
| D8  | Grid field documentation promises CSS units the field cannot parse              | apps/guide-stoat/src/steps/31-themes/GridField.tsx:4 (SPACING_DISPLAY)       |     3 |     1 | low      |
| D9  | The minimum sidebar width crops the overview canvas                             | apps/guide-stoat/src/steps/31-themes/Stoat.css:79 (.stoat-side)              |     5 |     1 | low      |
