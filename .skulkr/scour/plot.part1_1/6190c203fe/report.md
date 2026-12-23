# plot.part1_1: saturation

Repeated blind reviews of the area `plot.part1_1` (3 files, 215 lines) at the frozen commit
`6190c203fe`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.26. `skulkr scour report plot.part1_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.34 |    $0.08 |     1.4 |
|   2 | codex  |        5 |   2 |        6 |   3 |   3 |        6.8 |    0.8 |    11.1% | $0.35 |    $0.11 |     1.5 |
|   3 | codex  |        3 |   1 |        7 |   4 |   1 |        9.0 |    2.0 |    26.7% | $0.31 |    $0.14 |     1.4 |
|   4 | codex  |        5 |   2 |        9 |   6 |   0 |       20.3 |   11.3 |    31.1% | $0.37 |    $0.15 |     2.0 |
|   5 | codex  |        4 |   0 |        9 |   4 |   2 |       12.2 |    3.2 |    15.2% | $0.27 |    $0.18 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        14 |       14 |        5.0 |    3.3 |    18.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                             | where                                           | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------|-------------------------------------------------|------:|------:|----------|
| D1  | A whitespace-only title is drawn and given room, though every edit path treats it as no title      | packages/plot/src/chartTitle.ts:16 (chartTitle) |     – |     0 | low      |
| D2  | PlotView rebuilds its editing contribution on every render when `measure` is passed inline         | packages/plot/src/PlotView.tsx:54 (Inner)       |     – |     0 | low      |
| D3  | The bold chart title is measured at regular weight, so the space reserved for it is the wrong size | packages/plot/src/chartTitle.ts:17 (chartTitle) |     – |     0 | medium   |
| D4  | After its chart is deleted, PlotView ignores subsequent data props.                                | packages/plot/src/PlotView.tsx:30 (FEATURES)    |     – |     0 | medium   |
| D5  | Clearing a required title returns an object that violates the caller's type.                       | packages/plot/src/chartTitle.ts:29 (withTitle)  |     – |     0 | low      |
| D6  | Resizing a PlotView can discard its chart edits                                                    | packages/plot/src/PlotView.tsx:54 (Inner)       |     1 |     2 | medium   |
| D7  | Axis room reserves space for absent ticks and labels                                               | packages/plot/src/axes.ts:57 (axisRoom)         |     1 |     5 | low      |
| D8  | Chart titles can extend beyond both sides of the canvas                                            | packages/plot/src/chartTitle.ts:17 (chartTitle) |     1 |     3 | medium   |
| D9  | withTitle can return a title outside its declared type                                             | packages/plot/src/chartTitle.ts:27 (withTitle)  |     1 |     5 | low      |
| D10 | PlotView's text editor can open offset from the title                                              | packages/plot/src/PlotView.tsx:70 (Inner)       |     2 |     1 | medium   |
| D11 | Axis labels are painted over their neighbors when categories are close                             | packages/plot/src/axes.ts:79 (axisMarks)        |     2 |     1 | medium   |
| D12 | Dense xycharts in PlotView lose drag editing                                                       | packages/plot/src/PlotView.tsx:58 (Inner)       |     3 |     1 | medium   |
| D13 | Clearing an already empty title leaves the title field present instead of removing it              | packages/plot/src/chartTitle.ts:31 (withTitle)  |     4 |     1 | low      |
| D14 | A category label near the end of an XY axis can run off the canvas                                 | packages/plot/src/axes.ts:83 (axisMarks)        |     4 |     2 | medium   |
