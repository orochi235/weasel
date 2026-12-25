# plot.xychart: saturation

Repeated blind reviews of the area `plot.xychart` (27 files, 1522 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.10. `skulkr scour report plot.xychart` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.1 |
|   2 | codex  |       15 |  14 |       15 |  14 |   1 |       37.8 |   22.8 |    76.6% | $0.45 |    $0.05 |     1.6 |
|   3 | codex  |       10 |   1 |       16 |   6 |  10 |       17.2 |    1.2 |     8.7% | $0.38 |    $0.07 |     1.0 |
|   4 | codex  |       13 |   4 |       20 |   8 |   5 |       24.8 |    4.8 |    14.5% | $0.47 |    $0.08 |     1.6 |
|   5 | codex  |        8 |   5 |       25 |  12 |   5 |       36.5 |   11.5 |    21.1% | $0.33 |    $0.07 |     1.3 |
|   6 | codex  |        9 |   5 |       30 |  14 |   8 |       40.2 |   10.2 |    20.3% | $0.37 |    $0.07 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       13 |       18.1 |    5.1 |    28.0% |       – |
| all sources | Chao2     |         7 |       30 |        6.0 |   10.5 |    21.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                               | where                                                                 | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | Sankey layout with a tiny positive flow overflows height/flow, collapsing scale to zero and every node and ribbon to zero height                     | packages/plot/src/sankey/layout.ts:130                                |     1 |     1 | low      |
| D2  | An XY line chart drops missing (NaN) values before building the polyline, so the line is drawn across interior missing data rows instead of breaking | packages/plot/src/xychart/compile.ts:139                              |     1 |     3 | medium   |
| D3  | Timeline boxes drift off their slots as columns narrow                                                                                               | packages/plot/src/timeline/compile.ts:47 (compileTimeline)            |     2 |     2 | medium   |
| D4  | A named empty timeline section reserves an invisible header row                                                                                      | packages/plot/src/timeline/compile.ts:35 (compileTimeline)            |     2 |     2 | low      |
| D5  | Clearing a timeline event in the table keeps the old text                                                                                            | packages/plot/src/timeline/schema.ts:48 (timelineSchema event setter) |     2 |     3 | low      |
| D6  | A radar drag can store a value beyond an explicit rim                                                                                                | packages/plot/src/radar/editor.ts:23 (radarEditor.drag)               |     2 |     2 | medium   |
| D7  | Inserting a row into a chart with no series can silently do nothing                                                                                  | packages/plot/src/xychart/structure.ts:28 (eachRow)                   |     2 |     5 | medium   |
| D8  | The XY data table presents missing values as zero or NaN                                                                                             | packages/plot/src/xychart/schema.ts:41 (valueColumn)                  |     2 |     3 | medium   |
| D9  | The zoomed-out summary line can disappear even though it crosses the visible plot                                                                    | packages/plot/src/xychart/summary.ts:101 (xySummary)                  |     2 |     3 | medium   |
| D10 | Summary bins paint into the chart margins                                                                                                            | packages/plot/src/xychart/summary.ts:82 (xySummary)                   |     2 |     3 | medium   |
| D11 | A line summary with one populated bin has no visible mean for a constant series                                                                      | packages/plot/src/xychart/summary.ts:48 (meanPath)                    |     2 |     3 | medium   |
| D12 | The summary mean includes bar heights that the full chart clips away                                                                                 | packages/plot/src/xychart/summary.ts:98 (xySummary)                   |     2 |     2 | medium   |
| D13 | Equal explicit XY value bounds silently move the configured upper bound                                                                              | packages/plot/src/xychart/compile.ts:67 (xyValueDomain)               |     2 |     1 | low      |
| D14 | Switching from category labels to a numeric axis can delete empty rows                                                                               | packages/plot/src/xychart/structure.ts:107 (setXyXKind)               |     2 |     3 | medium   |
| D15 | Sankey endpoint labels overprint each other in an ordinary two-column chart                                                                          | packages/plot/src/sankey/compile.ts:19 (nodeLabels)                   |     2 |     1 | medium   |
| D16 | Binning two distant samples allocates storage for every empty bin between them                                                                       | packages/plot/src/xychart/bins.ts:34 (binXySeries)                    |     2 |     1 | medium   |
| D17 | Inserting a row drops its supplied category label on a numbered chart                                                                                | packages/plot/src/xychart/structure.ts:42 (insertXyRow)               |     3 |     1 | low      |
| D18 | Sankey self-links disappear into their own node                                                                                                      | packages/plot/src/sankey/layout.ts:175 (ribbons)                      |     4 |     2 | medium   |
| D19 | Timeline event stacks extend beyond the supplied chart height                                                                                        | packages/plot/src/timeline/compile.ts:53 (compileTimeline)            |     4 |     1 | medium   |
| D20 | Narrow timeline section headers spill into neighboring columns                                                                                       | packages/plot/src/timeline/compile.ts:64 (compileTimeline)            |     4 |     1 | low      |
| D21 | Sankey parallel flow labels overlap each other in an ordinary chart                                                                                  | packages/plot/src/sankey/compile.ts:44 (compileSankey)                |     4 |     1 | medium   |
| D22 | Timeline period labels overlap adjacent periods on narrow charts                                                                                     | packages/plot/src/timeline/compile.ts:79 (compileTimeline)            |     5 |     2 | medium   |
| D23 | Sankey node labels can extend past the chart bounds                                                                                                  | packages/plot/src/sankey/compile.ts:20 (nodeLabels)                   |     5 |     2 | medium   |
| D24 | Zoomed-out line summaries draw across portions that are clipped from the full line                                                                   | packages/plot/src/xychart/summary.ts:116 (binClippedLine)             |     5 |     2 | medium   |
| D25 | Line point markers at an explicit value bound spill across the plot edge                                                                             | packages/plot/src/xychart/compile.ts:211 (seriesMarks)                |     5 |     1 | low      |
| D26 | A row label passed when inserting a row on a numeric-axis chart is silently discarded                                                                | packages/plot/src/xychart/structure.ts:31 (eachRow)                   |     5 |     1 | low      |
| D27 | Radar settings silently substitute a different rim value when the bounds match                                                                       | packages/plot/src/radar/schema.ts:17 (bound)                          |     6 |     1 | low      |
| D28 | The timeline schema cannot restore an unnamed section                                                                                                | packages/plot/src/timeline/schema.ts:22 (timelineSchema)              |     6 |     1 | low      |
| D29 | Equal numeric X bounds leave spread-out marks on a constant axis                                                                                     | packages/plot/src/xychart/compile.ts:84 (categoryAxis)                |     6 |     1 | low      |
| D30 | XY data cells can fill a missing value but cannot clear an existing one                                                                              | packages/plot/src/xychart/schema.ts:42 (valueColumn)                  |     6 |     1 | medium   |
| D31 | Synthetic bin-edge samples change the displayed mean of a summarized line                                                                            | packages/plot/src/xychart/summary.ts:129 (binClippedLine)             |     6 |     1 | medium   |
