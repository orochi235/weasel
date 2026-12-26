# apps.guide-stoat.src.steps.47-diagram_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.47-diagram_2` (16 files, 1223 lines) at the frozen commit
`dc9b47f41c`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D13 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.31. `skulkr scour report apps.guide-stoat.src.steps.47-diagram_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.56 |    $0.11 |     2.6 |
|   2 | codex  |        4 |   2 |        7 |   4 |   3 |        8.3 |    1.3 |    16.0% | $0.52 |    $0.15 |     2.4 |
|   3 | codex  |        4 |   2 |        9 |   6 |   0 |       19.0 |   10.0 |    33.3% | $0.64 |    $0.19 |     3.0 |
|   4 | codex  |        7 |   3 |       12 |   7 |   2 |       21.2 |    9.2 |    26.7% | $0.75 |    $0.21 |     3.8 |
|   5 | codex  |        5 |   2 |       14 |   9 |   1 |       28.4 |   14.4 |    30.5% | $0.69 |    $0.23 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        10 |       26 |       39.6 |   13.6 |    15.9% |       – |
| all sources | Chao2     |        10 |       26 |        5.0 |   13.6 |    15.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                               | where                                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | An ordinary connector prevents a self-loop at either endpoint                        | apps/guide-stoat/src/steps/47-diagram/diagram.ts:36 (canConnectIn)         |     – |     0 | medium   |
| D2  | The Start color slider offers an edit after Start is gone                            | apps/guide-stoat/src/steps/47-diagram/toolbars.tsx:90 (HistoryBar)         |     – |     0 | low      |
| D3  | The Start color slider attempts to edit locked content                               | apps/guide-stoat/src/steps/47-diagram/toolbars.tsx:103 (HistoryBar)        |     – |     0 | medium   |
| D4  | Add box is enabled for a locked lane                                                 | apps/guide-stoat/src/steps/47-diagram/edits.ts:32 (canAddBox)              |     – |     0 | medium   |
| D5  | Add chart attempts insertion on a locked page                                        | apps/guide-stoat/src/steps/47-diagram/commands.ts:72 (useCommands)         |     – |     0 | medium   |
| D6  | One locked box prevents recoloring the entire document                               | apps/guide-stoat/src/steps/47-diagram/edits.ts:63 (recolor)                |     – |     0 | medium   |
| D7  | Auto layout claims a locked document is already arranged                             | apps/guide-stoat/src/steps/47-diagram/commands.ts:83 (useCommands)         |     – |     0 | low      |
| D8  | The 100% command returns to the first page from another page                         | apps/guide-stoat/src/steps/47-diagram/commands.ts:96 (useCommands)         |     – |     0 | medium   |
| D9  | The small-box painter uses an invisible stroke as visible fill                       | apps/guide-stoat/src/steps/47-diagram/drawBox.ts:132 (BOX_PAINTER)         |     – |     0 | low      |
| D10 | The history slider presents a blue fill when Start has a gradient                    | apps/guide-stoat/src/steps/47-diagram/toolbars.tsx:90 (HistoryBar)         |     – |     0 | low      |
| D11 | Successful auto layout leaves old failure text in the status line                    | apps/guide-stoat/src/steps/47-diagram/commands.ts:81 (useCommands)         |     – |     0 | low      |
| D12 | An earlier Open can overwrite a newer document command                               | apps/guide-stoat/src/steps/47-diagram/file.ts:35 (openFromFile)            |     – |     0 | medium   |
| D13 | Grouping a connector lets a second connector join the same boxes                     | apps/guide-stoat/src/steps/47-diagram/diagram.ts:36 (canConnectIn)         |     1 |     5 | medium   |
| D14 | Page commands operate on the previous page when the canvas shows only the pasteboard | apps/guide-stoat/src/steps/47-diagram/commands.ts:68 (useCommands)         |     1 |     1 | medium   |
| D15 | PDF export is enabled for a document with no pages                                   | apps/guide-stoat/src/steps/47-diagram/commands.ts:76 (useCommands)         |     1 |     5 | medium   |
| D16 | Fit page silently does nothing in a document with no pages                           | apps/guide-stoat/src/steps/47-diagram/commands.ts:101 (useCommands)        |     1 |     4 | medium   |
| D17 | Fit page can use the canvas width from before a sidebar resize                       | apps/guide-stoat/src/steps/47-diagram/sideFit.ts:39 (useSideFit)           |     1 |     1 | low      |
| D18 | An earlier Open can replace a newer document while its picker is pending             | apps/guide-stoat/src/steps/47-diagram/file.ts:40 (openFromFile)            |     2 |     3 | medium   |
| D19 | The Paint context menu depends on which member of a mixed selection is clicked       | apps/guide-stoat/src/steps/47-diagram/menus.ts:26 (CONTEXT_MENUS)          |     2 |     1 | low      |
| D20 | Resizing a box leaves its label in the old box                                       | apps/guide-stoat/src/steps/47-diagram/document.ts:69 (label)               |     3 |     2 | medium   |
| D21 | Small filled boxes lose visibly thick borders                                        | apps/guide-stoat/src/steps/47-diagram/drawBox.ts:83 (BOX_PAINTER)          |     3 |     1 | low      |
| D22 | A Chapter 46 document with a link fails to open                                      | apps/guide-stoat/src/steps/47-diagram/document.ts:119 (createBlankScene)   |     4 |     1 | medium   |
| D23 | Connector previews in the overview omit obstacle rerouting                           | apps/guide-stoat/src/steps/47-diagram/diagram.ts:89 (AvoidRouting)         |     4 |     1 | medium   |
| D24 | Boxes from older saved documents cannot be connected                                 | apps/guide-stoat/src/steps/47-diagram/file.ts:50 (openFromFile)            |     4 |     1 | medium   |
| D25 | Zoom In can zoom out after a wheel or pinch zoom                                     | apps/guide-stoat/src/steps/47-diagram/commands.ts:96 (useCommands)         |     5 |     1 | medium   |
| D26 | A narrow lane's title extends beyond its culling bounds                              | apps/guide-stoat/src/steps/47-diagram/drawBox.ts:122 (LANE_PAINTER.bounds) |     5 |     1 | low      |
