# apps.guide-stoat.src.steps.31-themes_3: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.31-themes_3` (11 files, 971 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.50, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.50. `skulkr scour report apps.guide-stoat.src.steps.31-themes_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |       12 |  12 |       12 |  12 |   0 |          – |      – |        – | $0.43 |    $0.04 |     2.8 |
|   2 | codex     |        5 |   0 |       12 |   7 |   5 |       14.4 |    2.5 |    17.0% | $0.32 |    $0.06 |     1.3 |
|   3 | codex     |        5 |   1 |       13 |   6 |   5 |       15.4 |    2.4 |    14.9% | $0.39 |    $0.09 |     1.6 |
|   4 | codex     |        5 |   0 |       13 |   5 |   3 |       16.1 |    3.1 |    12.8% | $0.37 |    $0.12 |     1.3 |
|   5 | carryover |        0 |   0 |       13 |   5 |   3 |       16.3 |    3.3 |    13.7% | $0.00 |    $0.12 |     0.0 |
|   6 | codex     |        3 |   3 |       16 |   8 |   3 |       24.9 |    8.9 |    22.4% | $0.64 |    $0.13 |     2.7 |
|   7 | codex     |        3 |   0 |       16 |   5 |   6 |       17.8 |    1.8 |    10.5% | $0.52 |    $0.17 |     2.2 |
|   8 | codex     |        3 |   0 |       16 |   5 |   3 |       19.6 |    3.6 |    11.5% | $0.67 |    $0.21 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex             | Chao2     |         7 |       16 |       19.6 |    3.6 |    11.3% |       – |
| carryover         | Chao2     |         1 |        0 |          – |      – |        – |       – |
| all sources       | Chao2     |         8 |       16 |        8.0 |    3.6 |    11.5% |       – |
| codex × carryover | Chapman   |         – |       16 |       16.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                 | where                                                                      | first | codex | carryover | severity |
|-----|----------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | Drawn boxes advance the Add Box label and color sequence                               | apps/guide-stoat/src/steps/31-themes/edits.ts:22 (addedBoxesOf)            |     1 |     1 |         0 | low      |
| D2  | A connector reverses direction when its boxes partially overlap                        | apps/guide-stoat/src/steps/31-themes/link.ts:30 (endsOf)                   |     1 |     4 |         0 | medium   |
| D3  | Diagonal links can stop outside a box's rounded corner                                 | apps/guide-stoat/src/steps/31-themes/link.ts:16 (edgeToward)               |     1 |     1 |         0 | low      |
| D4  | Add Box is enabled when the lane is locked                                             | apps/guide-stoat/src/steps/31-themes/edits.ts:32 (canAddBox)               |     1 |     2 |         0 | medium   |
| D5  | Recolor refuses the entire edit when a box is locked                                   | apps/guide-stoat/src/steps/31-themes/edits.ts:59 (recolor)                 |     1 |     1 |         0 | medium   |
| D6  | The Inspector offers a Y edit the lane layout immediately overwrites                   | apps/guide-stoat/src/steps/31-themes/properties.ts:18 (BOX_PROPERTIES)     |     1 |     1 |         0 | medium   |
| D7  | The history slider displays a color even when Start has a different fill or is missing | apps/guide-stoat/src/steps/31-themes/toolbars.tsx:95 (HistoryBar)          |     1 |     3 |         0 | medium   |
| D8  | Canceling the history slider can replace the original fill                             | apps/guide-stoat/src/steps/31-themes/toolbars.tsx:108 (HistoryBar)         |     1 |     4 |         0 | medium   |
| D9  | Canceling a color drag leaves the history coalescing window open                       | apps/guide-stoat/src/steps/31-themes/toolbars.tsx:109 (HistoryBar)         |     1 |     3 |         0 | medium   |
| D10 | The history slider attempts to mutate a locked Start box                               | apps/guide-stoat/src/steps/31-themes/toolbars.tsx:108 (HistoryBar)         |     1 |     2 |         0 | medium   |
| D11 | An earlier Open can overwrite a document opened later                                  | apps/guide-stoat/src/steps/31-themes/file.ts:29 (openFromFile)             |     1 |     3 |         0 | medium   |
| D12 | Duplicate can put a fifth box in a four-box lane                                       | apps/guide-stoat/src/steps/31-themes/lane.ts:7 (LANE_LAYOUT)               |     1 |     1 |         0 | medium   |
| D13 | Add box can give two live boxes the same generated label                               | apps/guide-stoat/src/steps/31-themes/edits.ts:43 (addBox)                  |     3 |     2 |         0 | low      |
| D14 | A connection handle can steal presses on another box in the overview                   | apps/guide-stoat/src/steps/31-themes/handle.ts:53 (connectAffordance)      |     6 |     3 |         0 | medium   |
| D15 | Stencil carry shows a landing preview when the boxes layer is locked                   | apps/guide-stoat/src/steps/31-themes/stencilDrop.ts:32 (dropStencilAction) |     6 |     3 |         0 | medium   |
| D16 | File errors disappear into toolbar overflow                                            | apps/guide-stoat/src/steps/31-themes/toolbars.tsx:133 (FileBar)            |     6 |     3 |         0 | medium   |
