# apps.chart.src.pages: saturation

Repeated blind reviews of the area `apps.chart.src.pages` (16 files, 779 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.32. `skulkr scour report apps.chart.src.pages` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.88 |        – |     1.6 |
|   2 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.35 |        – |     1.0 |
|   3 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.38 |        – |     1.2 |
|   4 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.37 |        – |     1.1 |
|   5 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.54 |        – |     1.8 |
|   6 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.22 |    $2.73 |     0.1 |
|   7 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.21 |    $2.94 |     0.1 |
|   8 | codex  |        2 |   2 |        3 |   2 |   1 |        3.4 |    0.4 |    43.8% | $0.14 |    $1.03 |     0.2 |
|   9 | codex  |        4 |   4 |        7 |   6 |   1 |       13.7 |    6.7 |    72.0% | $0.37 |    $0.49 |     1.6 |
|  10 | codex  |        4 |   1 |        8 |   4 |   4 |        9.8 |    1.8 |    27.3% | $0.39 |    $0.48 |     1.7 |
|  11 | codex  |        2 |   0 |        8 |   4 |   2 |       11.6 |    3.6 |    26.0% | $0.36 |    $0.53 |     1.6 |
|  12 | codex  |        4 |   2 |       10 |   6 |   2 |       18.3 |    8.3 |    31.4% | $0.43 |    $0.46 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |        7 |        9.3 |    2.3 |    24.5% |       – |
| all sources    | Chao2     |        17 |       11 |       12.0 |    5.6 |    28.2% |       – |
| claude × codex | Chapman   |         – |       10 |       10.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                 | where                                                                    | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | File Open fails on a saved document containing a locked group with children because replacement adds the locked group first and the add path refuses children under it | apps/chart/src/chartPersistence.ts:75                                    |     – |      0 |     0 | medium   |
| D2  | Overlapping imports race: a slower earlier import replaces the chart after a newer one has finished, so the last file chosen is not the one left open                  | apps/chart/src/importExport.tsx:30                                       |     6 |      0 |     2 | low      |
| D3  | Page Setup kept open across document replacement reusing the page ID applies a stale size draft to the new chart's page                                                | apps/chart/src/pages/ChartPageStrip.tsx:18 (with PageSetupDialog.tsx:28) |     8 |      0 |     1 | –        |
| D4  | Single-page export reports conversion warnings from unrelated pages outside the export scope                                                                           | apps/chart/src/importExport.tsx:41                                       |     8 |      0 |     1 | –        |
| D5  | A pending file load can replace a chart after Undo or Redo has restored a different chart                                                                              | apps/chart/src/chartPersistence.ts:86 (loadLatestChart)                  |     9 |      0 |     4 | medium   |
| D6  | Reordering two pages can switch the canvas to the other page                                                                                                           | apps/chart/src/pages/useChartPages.ts:33 (useChartPages)                 |     9 |      0 |     1 | medium   |
| D7  | Fitting a large custom page can leave much of it outside the viewport                                                                                                  | apps/chart/src/pages/useFittedView.ts:30 (useFittedView)                 |     9 |      0 |     4 | medium   |
| D8  | A square custom page can show an orientation that immediately disappears after Apply                                                                                   | apps/chart/src/pages/PageSetupDialog.tsx:30 (SetupDialog)                |     9 |      0 |     2 | low      |
| D9  | The export function accepts formats that cannot write                                                                                                                  | apps/chart/src/importExport.tsx:47 (exportChart)                         |    10 |      0 |     1 | low      |
| D10 | Undoing a chart replacement leaves the view fitted to the replacement chart                                                                                            | apps/chart/src/pages/useFittedView.ts:23 (useFittedView)                 |    12 |      0 |     1 | medium   |
| D11 | Add Page uses the last sheet when the displayed fallback is the first sheet                                                                                            | apps/chart/src/pages/AddPageDialog.tsx:15 (addChartPage)                 |    12 |      0 |     1 | low      |
| D12 | A carried pool previews a container that cannot receive it                                                                                                             | apps/chart/src/stencilDrop.ts:36 (stencilDrop)                           |     – |      0 |     0 | medium   |
| D13 | Stencil carry advertises an insertion gap that the drop ignores                                                                                                        | apps/chart/src/stencilDrop.ts:27 (dropStencil)                           |     – |      0 |     0 | medium   |
