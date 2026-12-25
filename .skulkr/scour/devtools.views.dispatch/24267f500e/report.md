# devtools.views.dispatch: saturation

Repeated blind reviews of the area `devtools.views.dispatch` (13 files, 901 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D6 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report devtools.views.dispatch` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        5 |   5 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.31 |    $0.07 |     1.1 |
|   3 | codex  |        5 |   3 |        9 |   7 |   2 |       17.2 |    8.2 |    49.5% | $0.35 |    $0.09 |     1.6 |
|   4 | codex  |        7 |   3 |       12 |   7 |   4 |       16.6 |    4.6 |    28.2% | $0.33 |    $0.09 |     1.3 |
|   5 | codex  |        6 |   3 |       15 |   9 |   3 |       25.8 |   10.8 |    30.9% | $0.35 |    $0.10 |     1.4 |
|   6 | codex  |        6 |   1 |       16 |   9 |   2 |       32.9 |   16.9 |    26.7% | $0.34 |    $0.11 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       27.8 |   12.8 |    23.7% |       – |
| all sources | Chao2     |         7 |       16 |        6.0 |   17.4 |    27.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                                                                                                                 | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A pending trace read that resolves after Clear appends its rows, so records from before Clear reappear in the trace log with no new canvas input | packages/devtools/src/views/DispatchView.tsx:104 (Clear handler), append at lines 58–64                                               |     1 |     1 | low      |
| D2  | Decision path leaves out later actions in a broadcast                                                                                            | packages/devtools/src/views/DecisionPath.tsx:14 (DecisionPath)                                                                        |     2 |     3 | medium   |
| D3  | Coordinate cells lose the padding that lines up their two values                                                                                 | packages/devtools/src/views/CoordTable.tsx:48 (show)                                                                                  |     2 |     3 | low      |
| D4  | Ranked rows merge the separate keymap and fallback rankings into one list                                                                        | packages/devtools/src/views/FallthroughDiagram.tsx:168 (RankedStage)                                                                  |     2 |     2 | low      |
| D5  | Ranked rows give no way to tell which contributor's binding won                                                                                  | packages/devtools/src/views/FallthroughDiagram.tsx:189 (RankedStage)                                                                  |     2 |     4 | medium   |
| D6  | A queued frame read can still start after the user leaves the Frame tab                                                                          | packages/devtools/src/views/FrameView.tsx:44 (FrameView)                                                                              |     2 |     5 | low      |
| D7  | A frame response arriving late from the previous connection overwrites the frame from the current connection                                     | packages/devtools/src/views/FrameView.tsx:44 (FrameView)                                                                              |     3 |     2 | medium   |
| D8  | The ranked stage shows a filter rejection when routing skipped the walk entirely                                                                 | packages/devtools/src/views/FallthroughDiagram.tsx:166 (RankedStage)                                                                  |     3 |     1 | medium   |
| D9  | Clear permanently drops trace records for inputs made after the click                                                                            | packages/devtools/src/views/DispatchView.tsx:63 (DispatchView)                                                                        |     3 |     3 | medium   |
| D10 | Clear can repopulate the trace table with input recorded before the click                                                                        | packages/devtools/src/views/DispatchView.tsx:63 (DispatchView)                                                                        |     4 |     1 | medium   |
| D11 | Broadcast hover marks multiple ranked rows as the current row                                                                                    | packages/devtools/src/views/FallthroughDiagram.tsx:186 (RankedStage)                                                                  |     4 |     1 | low      |
| D12 | Frame layer figures render aligned to the start of the column instead of lined up as numbers                                                     | packages/devtools/src/views/FrameView.tsx:29 (COLUMNS)                                                                                |     4 |     1 | low      |
| D13 | Dropped rows in the filter band don't show which contributor owns each binding                                                                   | packages/devtools/src/views/FallthroughDiagram.tsx:138 (FilterBand)                                                                   |     5 |     1 | medium   |
| D14 | After turning FPS off and quickly back on, the previous run's frame data can briefly show in the new run                                         | packages/devtools/src/views/FrameView.tsx:40 (FrameView)                                                                              |     5 |     1 | low      |
| D15 | In Safari, a fallthrough stage too wide for the view can't be scrolled with the keyboard because it can't take focus                             | packages/devtools/src/views/FallthroughDiagram.module.css:30 (.stage), packages/devtools/src/views/FallthroughDiagram.tsx:101 (Stage) |     5 |     1 | low      |
| D16 | The Escape story fixture lists matcher results in ranked order rather than the order they were actually evaluated                                | packages/devtools/src/views/FallthroughDiagram.fixtures.ts:19 (escapeInPathEdit)                                                      |     6 |     1 | low      |
