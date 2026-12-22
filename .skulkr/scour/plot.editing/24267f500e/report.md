# plot.editing: saturation

Repeated blind reviews of the area `plot.editing` (11 files, 825 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.27, or 40 occasions have run.
Stopped: the next defect would cost about $0.34, over the limit of $0.27 (4× the $0.07 going rate). The next defect should cost about $0.34. `skulkr scour report plot.editing` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $1.14 |    $0.16 |     1.8 |
|   2 | claude |        4 |   3 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $1.03 |    $0.22 |     2.1 |
|   3 | claude |        3 |   1 |       11 |   8 |   3 |       18.1 |    7.1 |    41.6% | $0.60 |    $0.25 |     1.4 |
|   4 | claude |        2 |   0 |       11 |   8 |   1 |       21.5 |   10.5 |    46.2% | $0.54 |    $0.30 |     1.3 |
|   5 | claude |        5 |   1 |       12 |   8 |   1 |       23.2 |   11.2 |    35.9% | $0.55 |    $0.32 |     1.2 |
|   6 | claude |        3 |   0 |       12 |   6 |   3 |       17.0 |    5.0 |    20.8% | $0.55 |    $0.37 |     1.1 |
|   7 | claude |        2 |   0 |       12 |   5 |   3 |       15.6 |    3.6 |    15.4% | $0.83 |    $0.44 |     1.3 |
|   8 | codex  |        1 |   1 |       13 |   6 |   3 |       18.3 |    5.3 |    18.8% | $0.02 |    $0.41 |     0.1 |
|   9 | codex  |       11 |   4 |       18 |   8 |   5 |       23.7 |    5.7 |    17.7% | $0.30 |    $0.31 |     1.9 |
|  10 | codex  |        8 |   8 |       26 |  16 |   5 |       49.0 |   23.0 |    31.8% | $0.34 |    $0.23 |     1.5 |
|  11 | codex  |        6 |   2 |       28 |  14 |   9 |       37.9 |    9.9 |    23.4% | $0.33 |    $0.22 |     1.4 |
|  12 | codex  |        7 |   0 |       28 |  11 |   8 |       34.9 |    6.9 |    16.2% | $0.35 |    $0.24 |     1.6 |
|  13 | codex  |        6 |   0 |       28 |  11 |   6 |       37.3 |    9.3 |    15.3% | $0.34 |    $0.25 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |       10 |       11.1 |    1.1 |     9.1% |       – |
| all sources    | Chao2     |        14 |       29 |       13.0 |   17.7 |    37.9% |       – |
| claude × codex | Chapman   |         – |       28 |       46.7 |   18.7 |        – |       5 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                    | where                                                                                                                          | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Dismissing an unchanged plot text editor calls scene.undo on a trimmed-tag spec diff, undoing an unrelated edit                                           | packages/plot/src/editing/textEdit.ts:55 (foldPlotText)                                                                        |     – |      0 |     0 | medium   |
| D2  | Hidden plot marks still emit drag handles because only the root's visibility and locking are checked                                                      | packages/plot/src/editing/handleLayer.ts:91 (plotHandles)                                                                      |     9 |      0 |     1 | medium   |
| D3  | Default plot frame ignores the root's rotation and scale, so handles and drags land wrong on a rotated or scaled plot                                     | packages/plot/src/editing/handleLayer.ts:42 (plotOrigin), :55 (createPlotFrame)                                                |     1 |      5 |     0 | medium   |
| D4  | Drag preview never shows marks the proposed spec adds, and keeps showing marks it drops                                                                   | packages/plot/src/editing/dragAction.ts:96 (previewIds)                                                                        |     1 |      4 |     1 | medium   |
| D5  | A whitespace-only title is drawn and given room, though every edit path treats it as no title                                                             | packages/plot/src/chartTitle.ts:16 (chartTitle)                                                                                |     1 |      2 |     0 | low      |
| D6  | foldPlotText compares typed text against a compile at the default measure instead of the view's measure                                                   | packages/plot/src/editing/textEdit.ts:28 (compiledText)                                                                        |     1 |      3 |     0 | low      |
| D7  | PlotView rebuilds its editing contribution on every render when `measure` is passed inline                                                                | packages/plot/src/PlotView.tsx:54 (Inner)                                                                                      |     1 |      2 |     0 | low      |
| D8  | plotHandleScratchOf throws on a null payload                                                                                                              | packages/plot/src/editing/handleLayer.ts:38 (plotHandleScratchOf)                                                              |     1 |      1 |     1 | low      |
| D9  | Handle regions recompute world poses for every handle and corner on every hit query, whatever the point                                                   | packages/plot/src/editing/handleLayer.ts:107 (handleAffordance), :42 (plotOrigin)                                              |     1 |      1 |     0 | low      |
| D10 | A drag that ends on its starting value still commits an empty "Edit value" undo entry                                                                     | packages/plot/src/editing/dragAction.ts:111 (createPlotDragAction → onEnd)                                                     |     2 |      4 |     1 | medium   |
| D11 | Box handles take the pointer over editable text, so double-clicking a gantt task name or timeline period label inside its bar never opens the text editor | packages/plot/src/editing/handleLayer.ts:108 (handleAffordance), packages/plot/src/editing/createPlotEditingContribution.ts:29 |     2 |      1 |     0 | medium   |
| D12 | Handles are placed from the document pose, but presses arrive in the shown world, so a plot inside a scrolled container gets offset handles               | packages/plot/src/editing/handleLayer.ts:44 (plotOrigin)                                                                       |     2 |      2 |     1 | medium   |
| D13 | A press inside a short box handle near its point handle hits the box handle instead of the point handle that is meant to win                              | packages/plot/src/editing/handleLayer.ts:107 (handleAffordance)                                                                |     3 |      1 |     0 | low      |
| D14 | The bold chart title is measured at regular weight, so the space reserved for it is the wrong size                                                        | packages/plot/src/chartTitle.ts:17 (chartTitle)                                                                                |     5 |      1 |     1 | medium   |
| D15 | The axis-aligned hit region for a rotated box handle can start a bar drag outside the visible handle.                                                     | packages/plot/src/editing/handleLayer.ts:115, :135                                                                             |     8 |      0 |     2 | medium   |
| D16 | Completing an in-progress drag overwrites a live plot data refresh.                                                                                       | packages/plot/src/editing/dragAction.ts:112 (createPlotDragAction)                                                             |     9 |      0 |     1 | medium   |
| D17 | Redo restores text that the chart editor rejected.                                                                                                        | packages/plot/src/editing/textEdit.ts:52 (foldPlotText)                                                                        |     9 |      0 |     1 | medium   |
| D18 | After its chart is deleted, PlotView ignores subsequent data props.                                                                                       | packages/plot/src/PlotView.tsx:30 (FEATURES)                                                                                   |     9 |      0 |     1 | medium   |
| D19 | Clearing a required title returns an object that violates the caller's type.                                                                              | packages/plot/src/chartTitle.ts:29 (withTitle)                                                                                 |     9 |      0 |     1 | low      |
| D20 | The first child's draw state controls every plot handle                                                                                                   | packages/plot/src/editing/handleLayer.ts:114 (placedHandles)                                                                   |    10 |      0 |     4 | medium   |
| D21 | A value drag can commit after its target is locked                                                                                                        | packages/plot/src/editing/dragAction.ts:108 (createPlotDragAction)                                                             |    10 |      0 |     4 | medium   |
| D22 | Redraw previews keep surviving marks in their old stacking slots                                                                                          | packages/plot/src/editing/redrawn.ts:28 (redrawnMarks)                                                                         |    10 |      0 |     2 | low      |
| D23 | A resize can rebuild marks after a transform writer removes the plot trait                                                                                | packages/plot/src/editing/resizeFollower.ts:16 (resized)                                                                       |    10 |      0 |     4 | low      |
| D24 | Closing unchanged text on a duplicated chart can undo the duplication                                                                                     | packages/plot/src/editing/textEdit.ts:27 (compiledText)                                                                        |    10 |      0 |     4 | high     |
| D25 | Text folding can undo an unrelated edit when the text editor made no write                                                                                | packages/plot/src/editing/textEdit.ts:57 (foldPlotText)                                                                        |    10 |      0 |     1 | medium   |
| D26 | The schema lookup loses the chart type required by its callbacks                                                                                          | packages/plot/src/editing/schemas.ts:30 (plotSchemaOf)                                                                         |    10 |      0 |     3 | medium   |
| D27 | The editor lookup accepts chart data of an unrelated kind                                                                                                 | packages/plot/src/editing/editors.ts:61 (plotEditorOf)                                                                         |    10 |      0 |     1 | low      |
| D28 | Plot handles can claim input on a layer hidden in the current view                                                                                        | packages/plot/src/editing/handleLayer.ts:171 (regionsAt)                                                                       |    11 |      0 |     1 | medium   |
| D29 | A drag keeps using its old axis after the host resizes the chart mid-drag                                                                                 | packages/plot/src/editing/dragAction.ts:108 (createPlotDragAction)                                                             |    11 |      0 |     3 | medium   |
