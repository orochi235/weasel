# apps.guide-stoat.src.steps.30-kit_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.30-kit_1` (10 files, 881 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.37, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.37. `skulkr scour report apps.guide-stoat.src.steps.30-kit_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.19 |    $0.05 |     1.2 |
|   2 | codex     |        6 |   3 |        7 |   4 |   3 |        8.3 |    1.3 |    16.0% | $0.36 |    $0.08 |     1.4 |
|   3 | codex     |        4 |   0 |        7 |   3 |   1 |        8.0 |    1.0 |    16.1% | $0.44 |    $0.14 |     1.9 |
|   4 | codex     |        5 |   2 |        9 |   4 |   2 |       12.0 |    3.0 |    15.8% | $0.30 |    $0.14 |     1.3 |
|   5 | codex     |        5 |   2 |       11 |   6 |   2 |       18.2 |    7.2 |    21.4% | $0.45 |    $0.16 |     1.9 |
|   6 | carryover |        0 |   0 |       11 |   6 |   2 |       18.5 |    7.5 |    22.1% | $0.00 |    $0.16 |     0.0 |
|   7 | codex     |        8 |   8 |       19 |  14 |   2 |       61.0 |   42.0 |    41.8% | $0.59 |    $0.12 |     3.2 |
|   8 | codex     |        5 |   2 |       21 |  13 |   5 |       35.8 |   14.8 |    31.7% | $0.65 |    $0.14 |     3.6 |
|   9 | codex     |        4 |   1 |       22 |  12 |   6 |       32.7 |   10.7 |    26.0% | $0.52 |    $0.16 |     2.7 |
|  10 | codex     |        6 |   1 |       23 |  11 |   6 |       32.1 |    9.1 |    20.9% | $0.47 |    $0.17 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| carryover         | Chao2     |         1 |        0 |          – |      – |        – |       – |
| codex             | Chao2     |         4 |       12 |       14.3 |    2.3 |    14.2% |       – |
| all sources       | Chao2     |        10 |       23 |       10.0 |    9.1 |    20.9% |       – |
| codex × carryover | Chapman   |         – |       23 |       23.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                | where                                                                                      | first | codex | carryover | severity |
|-----|-------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | Long box and group names push the page name out of the Boxes row                                      | apps/guide-stoat/src/steps/30-kit/Stoat.css:176 (.stoat-list-row)                          |     1 |     5 |         0 | medium   |
| D2  | Escape can cancel a carry and still insert its stencil                                                | apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:102 (StencilPalette)                  |     1 |     5 |         0 | medium   |
| D3  | Drawing a box in an entered group inserts it outside the group                                        | apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx:31 (BoxInsert)                             |     1 |     2 |         0 | medium   |
| D4  | Ending one stencil carry erases the ghost of another                                                  | apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:87 (StencilPalette)                   |     1 |     4 |         0 | low      |
| D5  | Grid spacing documentation promises CSS units the field does not support                              | apps/guide-stoat/src/steps/30-kit/GridField.tsx:4 (GridField)                              |     2 |     1 |         0 | low      |
| D6  | The dispatch log skips the newly active canvas's buffered records                                     | apps/guide-stoat/src/steps/30-kit/DispatchLog.tsx:79 (DispatchLog)                         |     2 |     1 |         0 | medium   |
| D7  | Narrowing the sidebar clips the overview canvas                                                       | apps/guide-stoat/src/steps/30-kit/Stoat.css:68 (.stoat-side)                               |     2 |     2 |         0 | medium   |
| D8  | A narrow guide viewport pushes the sidebar out of the app                                             | apps/guide-stoat/src/steps/30-kit/Stoat.css:61 (.stoat-body)                               |     4 |     1 |         0 | medium   |
| D9  | Page captions remain visible over the pasteboard after the page leaves the view                       | apps/guide-stoat/src/steps/30-kit/PageCaption.tsx:10 (PageCaption)                         |     4 |     1 |         0 | low      |
| D10 | Stencil arrow navigation runs backward in a right-to-left layout                                      | apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:18 (KEYS)                             |     5 |     1 |         0 | low      |
| D11 | The resize seam moves opposite the pointer in right-to-left layout                                    | apps/guide-stoat/src/steps/30-kit/Panels.tsx:40 (Panels)                                   |     5 |     1 |         0 | low      |
| D12 | Canceling a stencil press can leave a pointer session open after the palette unmounts                 | apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:114 (StencilPalette)                  |     7 |     4 |         0 | medium   |
| D13 | A sub-threshold stencil press activates after release outside its cell                                | apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:100 (StencilPalette)                  |     7 |     2 |         0 | low      |
| D14 | A picture on the backdrop layer is missing from the Boxes panel                                       | apps/guide-stoat/src/steps/30-kit/SelectionList.tsx:23 (listedOf)                          |     7 |     1 |         0 | low      |
| D15 | Drawing on a hidden Boxes layer records an invisible box                                              | apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx:47 (BoxInsert)                             |     7 |     2 |         0 | medium   |
| D16 | Explicit no-fill and no-stroke insert styles turn into preference colors                              | apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx:54 (BoxInsert)                             |     7 |     1 |         0 | low      |
| D17 | A flipped canvas clips away its page caption                                                          | apps/guide-stoat/src/steps/30-kit/PageCaption.tsx:12 (PageCaption)                         |     7 |     3 |         0 | low      |
| D18 | The sidebar border is on the outside edge in right-to-left layouts                                    | apps/guide-stoat/src/steps/30-kit/Panels.tsx:47 (Panels)                                   |     7 |     2 |         0 | low      |
| D19 | A long page name can hide the box name in the Boxes panel                                             | apps/guide-stoat/src/steps/30-kit/Stoat.css:224 (.stoat-list-page)                         |     7 |     3 |         0 | medium   |
| D20 | A secondary touch drag can swallow the first finger's stencil tap                                     | apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:109 (StencilPalette.press)            |     8 |     1 |         0 | low      |
| D21 | A short wide frame collapses the dispatch log to zero height                                          | apps/guide-stoat/src/steps/30-kit/Stoat.css:143 (.stoat-dispatches)                        |     8 |     1 |         0 | medium   |
| D22 | The stacked overview is cut off in a narrow frame                                                     | apps/guide-stoat/src/steps/30-kit/Stoat.css:95 (.stoat-body[data-stacked] .stoat-side > *) |     9 |     2 |         0 | low      |
| D23 | Deeply nested items lose their labels in the Boxes list because the indentation uses up the row width | apps/guide-stoat/src/steps/30-kit/Stoat.css:122 (Boxes list indentation)                   |    10 |     1 |         0 | low      |
