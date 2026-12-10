# ui.components.ToolbarDock: saturation

Repeated blind reviews of the area `ui.components.ToolbarDock` (12 files, 1548 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (10.5%). The next defect should cost about $0.09. `skulkr scour report ui.components.ToolbarDock` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       16 |  16 |       17 |  17 |   0 |       85.0 |   68.0 |    88.9% | $0.19 |    $0.01 |     1.9 |
|   3 | codex  |       13 |   3 |       20 |  10 |  10 |       23.3 |    3.3 |    16.7% | $0.20 |    $0.02 |     1.8 |
|   4 | codex  |       14 |   2 |       22 |  10 |   2 |       40.8 |   18.8 |    20.1% | $0.21 |    $0.03 |     1.7 |
|   5 | codex  |       20 |   4 |       26 |   9 |   6 |       31.4 |    5.4 |    10.5% | $0.29 |    $0.03 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       26 |       31.4 |    5.4 |    10.5% |       – |
| all sources | Chao2     |         5 |       26 |        5.0 |    5.4 |    10.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                      | where                                                                                          | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Releasing a toolbar drag can overwrite a newer layout update to another toolbar.            | packages/ui/src/components/ToolbarDock/useDockDrag.ts:135 and :145                             |     1 |     4 | medium   |
| D2  | Server rendering a placed toolbar throws                                                    | packages/ui/src/components/ToolbarDock/barHosts.ts:27 (useBarHosts)                            |     2 |     4 | medium   |
| D3  | Development warnings retain removed toolbar IDs indefinitely                                | packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:46 (warnNowhere)                        |     2 |     4 | low      |
| D4  | Empty docks on the same edge share one drop target                                          | packages/ui/src/components/ToolbarDock/dockTear.ts:95 (emptyDropAt)                            |     2 |     4 | medium   |
| D5  | Keyboard moves enter rows whose toolbars are all hidden                                     | packages/ui/src/components/ToolbarDock/dockDrop.ts:205 (keyTarget)                             |     2 |     4 | medium   |
| D6  | Nested ToolbarDocks participate in the outer dock's hit testing                             | packages/ui/src/components/ToolbarDock/dockDrop.ts:85 (measureDocks)                           |     2 |     4 | medium   |
| D7  | The final pointer position does not determine the drop                                      | packages/ui/src/components/ToolbarDock/useDockDrag.ts:142 (useDockDrag)                        |     2 |     4 | medium   |
| D8  | A drag can commit to a dock removed by the host                                             | packages/ui/src/components/ToolbarDock/useDockDrag.ts:136 (useDockDrag)                        |     2 |     1 | medium   |
| D9  | A no-op drop can move a toolbar past a hidden neighbor                                      | packages/ui/src/components/ToolbarDock/dockDrop.ts:79 (spreadTarget)                           |     2 |     1 | medium   |
| D10 | Recreating bar definitions discards an unacknowledged move                                  | packages/ui/src/components/ToolbarDock/useDockDrag.ts:75 (useDockDrag)                         |     2 |     2 | medium   |
| D11 | Removed toolbars leave their handle closures in a mounted dock                              | packages/ui/src/components/ToolbarDock/useDockDrag.ts:199 (useStableHandlers)                  |     2 |     4 | low      |
| D12 | The spring takes a gap even when every end toolbar is hidden                                | packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:108 (ToolbarDock)                       |     2 |     4 | medium   |
| D13 | Keyboard move announcements omit the destination dock                                       | packages/ui/src/components/ToolbarDock/dockDrop.ts:245 (placeWords)                            |     2 |     2 | medium   |
| D14 | A toolbar's text direction can reverse its keyboard moves                                   | packages/ui/src/components/ToolbarDock/useDockDrag.ts:176 (useDockDrag)                        |     2 |     2 | low      |
| D15 | Fractional destination rows throw in the public move helper                                 | packages/ui/src/components/ToolbarDock/layout.ts:180 (moveBar)                                 |     2 |     3 | low      |
| D16 | Custom dock handles lose focus on keyboard moves between slots                              | packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)                         |     2 |     4 | medium   |
| D17 | A dragged floating toolbar stays behind later floating toolbars                             | packages/ui/src/components/ToolbarDock/floatingLayer.tsx:28 (floatPlaces)                      |     2 |     1 | medium   |
| D18 | An enclosing side dock turns nested top and bottom rows vertical                            | packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:141 (.left .row and .right .row) |     3 |     1 | low      |
| D19 | Dragging a custom handle on a touchscreen can scroll the page instead of moving the toolbar | packages/ui/src/components/ToolbarDock/dockContext.ts:44 (useDockHandle)                       |     3 |     2 | medium   |
| D20 | Layout reconciliation can place a newly added bar ID twice                                  | packages/ui/src/components/ToolbarDock/layout.ts:141 (resolveLayout)                           |     3 |     1 | low      |
| D21 | Rows whose RTL direction is set by CSS show drop markers on the wrong side.                 | packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:189 (drop-marker selectors)      |     4 |     2 | low      |
| D22 | Disabling movement during an active drag still allows the drop to commit.                   | packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:80 (ToolbarDock)                        |     4 |     2 | medium   |
| D23 | A populated dock can block the entire drop zone of another dock on the same edge.           | packages/ui/src/components/ToolbarDock/dockTear.ts:106 (tearStep)                              |     5 |     1 | medium   |
| D24 | Moving a floating toolbar with a numeric ID fails to raise it in the floating stack.        | packages/ui/src/components/ToolbarDock/layout.ts:170 (moveBar)                                 |     5 |     1 | low      |
| D25 | The lab displays the wrong reorder shortcut on Windows and Linux.                           | packages/ui/src/components/ToolbarDock/lab/ToolbarDock.stories.tsx:68 (DockLab)                |     5 |     1 | low      |
| D26 | Scrolling during a drag leaves drop hit testing at the old screen position.                 | packages/ui/src/components/ToolbarDock/useDockDrag.ts:124 (useDockDrag)                        |     5 |     1 | low      |
