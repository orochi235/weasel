# apps.guide-stoat.src.steps.46-chart_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.46-chart_1` (21 files, 1683 lines) at the frozen commit
`5c8b200f1e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.36. `skulkr scour report apps.guide-stoat.src.steps.46-chart_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.32 |    $0.04 |     2.2 |
|   2 | codex  |        8 |   4 |       13 |   9 |   4 |       18.1 |    5.1 |    28.0% | $0.53 |    $0.06 |     2.6 |
|   3 | codex  |        6 |   1 |       14 |   8 |   3 |       21.1 |    7.1 |    25.3% | $0.48 |    $0.09 |     2.0 |
|   4 | codex  |        5 |   1 |       15 |   8 |   3 |       23.0 |    8.0 |    22.9% | $0.40 |    $0.12 |     1.6 |
|   5 | codex  |        8 |   1 |       16 |   8 |   2 |       28.8 |   12.8 |    19.8% | $0.45 |    $0.14 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       28.8 |   12.8 |    19.8% |       – |
| all sources | Chao2     |         5 |       16 |        5.0 |   12.8 |    19.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                     | where                                                                             | first | codex | severity |
|-----|----------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Drawing a box inside an entered group inserts it outside the group         | apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:31 (BoxInsert)                  |     1 |     5 | medium   |
| D2  | Add chart runs on a locked destination and throws                          | apps/guide-stoat/src/steps/46-chart/commands.ts:71 (useCommands)                  |     1 |     5 | medium   |
| D3  | The overview can resize a box below the main canvas's minimum              | apps/guide-stoat/src/steps/46-chart/Stoat.tsx:314 (StoatEditor)                   |     1 |     1 | medium   |
| D4  | Add box runs when the lane is locked                                       | apps/guide-stoat/src/steps/46-chart/Stoat.tsx:185 (StoatEditor)                   |     1 |     2 | medium   |
| D5  | Add chart uses the page's document id as its scene node id                 | apps/guide-stoat/src/steps/46-chart/chart.ts:68 (addChart)                        |     1 |     2 | medium   |
| D6  | Chart insertion and single-page export target a page outside the view      | apps/guide-stoat/src/steps/46-chart/commands.ts:62 (useCommands)                  |     1 |     1 | medium   |
| D7  | Ending one stencil carry removes another pointer's ghost                   | apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:86 (StencilPalette)        |     1 |     4 | low      |
| D8  | Hiding a page in Paint order leaves its paper visible                      | apps/guide-stoat/src/steps/46-chart/TreePanel.tsx:66 (TreePanel)                  |     1 |     1 | low      |
| D9  | The paste status applies the first omission's reason to every omitted node | apps/guide-stoat/src/steps/46-chart/clipboard.ts:18 (omissionNote)                |     1 |     1 | low      |
| D10 | Hidden boxes still attract connector snapping                              | apps/guide-stoat/src/steps/46-chart/centers.ts:13 (BOX_CENTERS.collect)           |     2 |     4 | medium   |
| D11 | Escape can turn a canceled stencil drag into an insertion                  | apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:100 (StencilPalette.press) |     2 |     3 | medium   |
| D12 | Chart edits discard visibility changes made in the Order panel             | apps/guide-stoat/src/steps/46-chart/TreePanel.tsx:66 (TreePanel)                  |     2 |     1 | medium   |
| D13 | Fit page is enabled in a document with no pages                            | apps/guide-stoat/src/steps/46-chart/commands.ts:83 (useCommands)                  |     2 |     1 | low      |
| D14 | The 100% command jumps away from the current page                          | apps/guide-stoat/src/steps/46-chart/commands.ts:86 (useCommands)                  |     3 |     3 | medium   |
| D15 | A pending Open can overwrite a newer document                              | apps/guide-stoat/src/steps/46-chart/commands.ts:44 (useCommands)                  |     4 |     1 | medium   |
| D16 | New documents show a last history step from the previous document          | apps/guide-stoat/src/steps/46-chart/HistoryPanel.tsx:15 (HistoryPanel)            |     5 |     1 | low      |
