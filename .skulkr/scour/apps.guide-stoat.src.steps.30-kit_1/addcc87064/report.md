# apps.guide-stoat.src.steps.30-kit_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.30-kit_1` (12 files, 881 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.27. `skulkr scour report apps.guide-stoat.src.steps.30-kit_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.19 |    $0.05 |     1.2 |
|   2 | codex  |        6 |   3 |        7 |   4 |   3 |        8.3 |    1.3 |    16.0% | $0.36 |    $0.08 |     1.4 |
|   3 | codex  |        4 |   0 |        7 |   3 |   1 |        8.0 |    1.0 |    16.1% | $0.44 |    $0.14 |     1.9 |
|   4 | codex  |        5 |   2 |        9 |   4 |   2 |       12.0 |    3.0 |    15.8% | $0.30 |    $0.14 |     1.3 |
|   5 | codex  |        5 |   2 |       11 |   6 |   2 |       18.2 |    7.2 |    21.4% | $0.45 |    $0.16 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       18.2 |    7.2 |    21.4% |       – |
| all sources | Chao2     |         5 |       11 |        5.0 |    7.2 |    21.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                          | where                                                                     | first | codex | severity |
|-----|---------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Long box and group names push the page name out of the Boxes row                | apps/guide-stoat/src/steps/30-kit/Stoat.css:176 (.stoat-list-row)         |     1 |     5 | medium   |
| D2  | Escape can cancel a carry and still insert its stencil                          | apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:102 (StencilPalette) |     1 |     5 | medium   |
| D3  | Drawing a box in an entered group inserts it outside the group                  | apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx:31 (BoxInsert)            |     1 |     2 | medium   |
| D4  | Ending one stencil carry erases the ghost of another                            | apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:87 (StencilPalette)  |     1 |     4 | low      |
| D5  | Grid spacing documentation promises CSS units the field does not support        | apps/guide-stoat/src/steps/30-kit/GridField.tsx:4 (GridField)             |     2 |     1 | low      |
| D6  | The dispatch log skips the newly active canvas's buffered records               | apps/guide-stoat/src/steps/30-kit/DispatchLog.tsx:79 (DispatchLog)        |     2 |     1 | medium   |
| D7  | Narrowing the sidebar clips the overview canvas                                 | apps/guide-stoat/src/steps/30-kit/Stoat.css:68 (.stoat-side)              |     2 |     2 | medium   |
| D8  | A narrow guide viewport pushes the sidebar out of the app                       | apps/guide-stoat/src/steps/30-kit/Stoat.css:61 (.stoat-body)              |     4 |     1 | medium   |
| D9  | Page captions remain visible over the pasteboard after the page leaves the view | apps/guide-stoat/src/steps/30-kit/PageCaption.tsx:10 (PageCaption)        |     4 |     1 | low      |
| D10 | Stencil arrow navigation runs backward in a right-to-left layout                | apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:18 (KEYS)            |     5 |     1 | low      |
| D11 | The resize seam moves opposite the pointer in right-to-left layout              | apps/guide-stoat/src/steps/30-kit/Panels.tsx:40 (Panels)                  |     5 |     1 | low      |
