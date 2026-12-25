# plot.pie: saturation

Repeated blind reviews of the area `plot.pie` (13 files, 970 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D7 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.14. `skulkr scour report plot.pie` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.15 |    $0.07 |     0.1 |
|   2 | codex  |        8 |   8 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.32 |    $0.05 |     1.3 |
|   3 | codex  |        7 |   2 |       12 |   7 |   5 |       15.3 |    3.3 |    24.0% | $0.32 |    $0.07 |     1.4 |
|   4 | codex  |        9 |   4 |       16 |  10 |   2 |       34.8 |   18.8 |    33.9% | $0.34 |    $0.07 |     1.5 |
|   5 | codex  |        6 |   3 |       19 |  12 |   3 |       38.2 |   19.2 |    33.3% | $0.29 |    $0.07 |     1.1 |
|   6 | codex  |        8 |   1 |       20 |  12 |   2 |       50.0 |   30.0 |    28.1% | $0.38 |    $0.09 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       22 |       64.0 |   42.0 |    31.8% |       – |
| all sources | Chao2     |         7 |       22 |        6.0 |   42.0 |    31.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                 | where                                                   | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | replacePlotData removes every child of the plot root, deleting unrelated non-mark children such as annotations                         | packages/plot/src/plotScene.ts:115 (replacePlotData)    |     – |     0 | medium   |
| D2  | setRadarValue accepts a fractional axis index, makes no edit, and can zero-fill sparse entries instead of throwing                     | packages/plot/src/radar/edit.ts:10 (setRadarValue)      |     – |     0 | low      |
| D3  | A pie legend with many slices extends outside the chart because its row stack is centered without being fitted to the available height | packages/plot/src/pie/compile.ts:62                     |     1 |     1 | low      |
| D4  | Editing plot data removes every child of the plot root, deleting unrelated children such as annotations                                | packages/plot/src/plotScene.ts:114                      |     1 |     1 | medium   |
| D5  | Redrawing a plot changes the stacking of an annotation between marks                                                                   | packages/plot/src/plotScene.ts:132 (plotMarkOps)        |     2 |     4 | medium   |
| D6  | Aggregation hides annotations placed between series marks                                                                              | packages/plot/src/plotShape.ts:70 (keptChildren)        |     2 |     4 | medium   |
| D7  | The aggregation cutoff uses the outer box instead of the spacing of plotted marks                                                      | packages/plot/src/plotShape.ts:41 (spacingOf)           |     2 |     5 | medium   |
| D8  | A plot root loses its styled background and border when it aggregates                                                                  | packages/plot/src/plotShape.ts:95 (plotShape)           |     2 |     1 | medium   |
| D9  | Undo callbacks see marks drawn with the previous drawing settings                                                                      | packages/plot/src/plotViewSync.ts:88 (usePlotPropsSync) |     2 |     1 | low      |
| D10 | Quadrant points at the right edge put their labels outside the chart                                                                   | packages/plot/src/quadrant/compile.ts:113 (pointMarks)  |     2 |     5 | medium   |
| D11 | A long top-spoke label can collapse an otherwise roomy radar                                                                           | packages/plot/src/radar/compile.ts:154 (compileRadar)   |     2 |     2 | medium   |
| D12 | Radar dragging can stop short of an explicit fractional endpoint                                                                       | packages/plot/src/radar/edit.ts:44 (radarValueAt)       |     2 |     3 | medium   |
| D13 | Undo restores old marks even after an external chart replaces their spec                                                               | packages/plot/src/plotViewSync.ts:74 (usePlotPropsSync) |     3 |     1 | medium   |
| D14 | Equal explicit radar bounds silently move the requested rim                                                                            | packages/plot/src/radar/compile.ts:41 (radarDomain)     |     3 |     3 | medium   |
| D15 | Resizing a plot discards the custom measurement used to create it                                                                      | packages/plot/src/plotScene.ts:150 (replacePlotData)    |     4 |     1 | medium   |
| D16 | An open radar drag loses the point being dragged as it crosses the rim                                                                 | packages/plot/src/radar/compile.ts:140 (curveMarks)     |     4 |     1 | medium   |
| D17 | Editing one radar value creates zero-valued points on other axes                                                                       | packages/plot/src/radar/edit.ts:12 (setRadarValue)      |     4 |     1 | medium   |
| D18 | A dense chart's aggregated summary keeps showing the old value during a drag                                                           | packages/plot/src/plotShape.ts:89 (plotShape)           |     4 |     1 | medium   |
| D19 | Redrawing a plot can mint a mark node ID that collides with a retained annotation's node ID                                            | packages/plot/src/plotScene.ts:76 (markSpecs)           |     5 |     1 | medium   |
| D20 | Radar collapses negative values when only a zero rim is specified                                                                      | packages/plot/src/radar/compile.ts:38 (radarDomain)     |     5 |     1 | medium   |
| D21 | Radar curve geometry can extend outside the polygon graticule                                                                          | packages/plot/src/radar/compile.ts:119 (curveMarks)     |     5 |     2 | medium   |
| D22 | An undo redraw can overwrite a newer chart supplied synchronously by onChange                                                          | packages/plot/src/plotViewSync.ts:98 (usePlotPropsSync) |     6 |     1 | medium   |
