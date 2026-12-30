# ui.components.ToolbarDock: saturation

Repeated blind reviews of the area `ui.components.ToolbarDock` (13 files, 1548 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D48 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.10. `skulkr ledger report ui.components.ToolbarDock` rewrites this file from the ledger.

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
|   6 | codex  |       11 |  11 |       37 |  20 |   6 |       64.8 |   27.8 |    23.8% | $0.37 |    $0.03 |     1.5 |
|   7 | codex  |        8 |   0 |       37 |  12 |  14 |       41.4 |    4.4 |    10.4% | $0.32 |    $0.04 |     1.5 |
|   8 | codex  |       13 |   3 |       40 |  13 |   8 |       49.2 |    9.2 |    11.5% | $0.34 |    $0.05 |     1.8 |
|   9 | codex  |       12 |   1 |       41 |  11 |   9 |       47.0 |    6.0 |     8.5% | $0.33 |    $0.06 |     1.4 |
|  10 | codex  |       12 |   2 |       43 |  13 |   6 |       55.7 |   12.7 |     9.8% | $0.35 |    $0.06 |     1.5 |
|  11 | codex  |        7 |   7 |       50 |  20 |   6 |       80.3 |   30.3 |    14.9% | $0.49 |    $0.06 |     3.6 |
|  12 | codex  |        7 |   4 |       54 |  21 |   9 |       76.5 |   22.5 |    14.5% | $0.49 |    $0.07 |     3.8 |
|  13 | codex  |        6 |   5 |       59 |  26 |   8 |       98.0 |   39.0 |    17.7% | $0.49 |    $0.07 |     3.2 |
|  14 | codex  |       11 |   7 |       66 |  30 |  11 |      104.0 |   38.0 |    18.8% | $0.50 |    $0.07 |     3.7 |
|  15 | codex  |        9 |   5 |       71 |  34 |  10 |      124.9 |   53.9 |    20.4% | $0.46 |    $0.07 |     3.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       28 |       72.1 |   44.1 |    47.9% |       – |
| all sources | Chao2     |        15 |       71 |       15.0 |   53.9 |    20.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                   | where                                                                                          | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Releasing a toolbar drag can overwrite a newer layout update to another toolbar.                                         | packages/ui/src/components/ToolbarDock/useDockDrag.ts:135 and :145                             |     1 |     4 | medium   |
| D2  | Server rendering a placed toolbar throws                                                                                 | packages/ui/src/components/ToolbarDock/barHosts.ts:27 (useBarHosts)                            |     2 |     4 | medium   |
| D3  | Development warnings retain removed toolbar IDs indefinitely                                                             | packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:46 (warnNowhere)                        |     2 |     4 | low      |
| D4  | Empty docks on the same edge share one drop target                                                                       | packages/ui/src/components/ToolbarDock/dockTear.ts:95 (emptyDropAt)                            |     2 |     4 | medium   |
| D5  | Keyboard moves enter rows whose toolbars are all hidden                                                                  | packages/ui/src/components/ToolbarDock/dockDrop.ts:205 (keyTarget)                             |     2 |     4 | medium   |
| D6  | Nested ToolbarDocks participate in the outer dock's hit testing                                                          | packages/ui/src/components/ToolbarDock/dockDrop.ts:85 (measureDocks)                           |     2 |     4 | medium   |
| D7  | The final pointer position does not determine the drop                                                                   | packages/ui/src/components/ToolbarDock/useDockDrag.ts:142 (useDockDrag)                        |     2 |     4 | medium   |
| D8  | A drag can commit to a dock removed by the host                                                                          | packages/ui/src/components/ToolbarDock/useDockDrag.ts:136 (useDockDrag)                        |     2 |     1 | medium   |
| D9  | A no-op drop can move a toolbar past a hidden neighbor                                                                   | packages/ui/src/components/ToolbarDock/dockDrop.ts:79 (spreadTarget)                           |     2 |     1 | medium   |
| D10 | Recreating bar definitions discards an unacknowledged move                                                               | packages/ui/src/components/ToolbarDock/useDockDrag.ts:75 (useDockDrag)                         |     2 |     2 | medium   |
| D11 | Removed toolbars leave their handle closures in a mounted dock                                                           | packages/ui/src/components/ToolbarDock/useDockDrag.ts:199 (useStableHandlers)                  |     2 |     4 | low      |
| D12 | The spring takes a gap even when every end toolbar is hidden                                                             | packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:108 (ToolbarDock)                       |     2 |     4 | medium   |
| D13 | Keyboard move announcements omit the destination dock                                                                    | packages/ui/src/components/ToolbarDock/dockDrop.ts:245 (placeWords)                            |     2 |     2 | medium   |
| D14 | A toolbar's text direction can reverse its keyboard moves                                                                | packages/ui/src/components/ToolbarDock/useDockDrag.ts:176 (useDockDrag)                        |     2 |     2 | low      |
| D15 | Fractional destination rows throw in the public move helper                                                              | packages/ui/src/components/ToolbarDock/layout.ts:180 (moveBar)                                 |     2 |     3 | low      |
| D16 | Custom dock handles lose focus on keyboard moves between slots                                                           | packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)                         |     2 |     4 | medium   |
| D17 | A dragged floating toolbar stays behind later floating toolbars                                                          | packages/ui/src/components/ToolbarDock/floatingLayer.tsx:28 (floatPlaces)                      |     2 |     1 | medium   |
| D18 | An enclosing side dock turns nested top and bottom rows vertical                                                         | packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:141 (.left .row and .right .row) |     3 |     1 | low      |
| D19 | Dragging a custom handle on a touchscreen can scroll the page instead of moving the toolbar                              | packages/ui/src/components/ToolbarDock/dockContext.ts:44 (useDockHandle)                       |     3 |     2 | medium   |
| D20 | Layout reconciliation can place a newly added bar ID twice                                                               | packages/ui/src/components/ToolbarDock/layout.ts:141 (resolveLayout)                           |     3 |     1 | low      |
| D21 | Rows whose RTL direction is set by CSS show drop markers on the wrong side.                                              | packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:189 (drop-marker selectors)      |     4 |     2 | low      |
| D22 | Disabling movement during an active drag still allows the drop to commit.                                                | packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:80 (ToolbarDock)                        |     4 |     2 | medium   |
| D23 | A populated dock can block the entire drop zone of another dock on the same edge.                                        | packages/ui/src/components/ToolbarDock/dockTear.ts:106 (tearStep)                              |     5 |     1 | medium   |
| D24 | Moving a floating toolbar with a numeric ID fails to raise it in the floating stack.                                     | packages/ui/src/components/ToolbarDock/layout.ts:170 (moveBar)                                 |     5 |     1 | low      |
| D25 | The lab displays the wrong reorder shortcut on Windows and Linux.                                                        | packages/ui/src/components/ToolbarDock/lab/ToolbarDock.stories.tsx:68 (DockLab)                |     5 |     1 | low      |
| D26 | Scrolling during a drag leaves drop hit testing at the old screen position.                                              | packages/ui/src/components/ToolbarDock/useDockDrag.ts:124 (useDockDrag)                        |     5 |     1 | low      |
| D27 | Wrapped side docks apply far-end alignment on the wrong axis                                                             | packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:165 (.spring + .slot)            |     6 |     5 | medium   |
| D28 | A hidden first end bar can strand the next wrapped end bar at the start                                                  | packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:110 (ToolbarDock)                       |     6 |     3 | medium   |
| D29 | Render callbacks run for every dock drag update                                                                          | packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:141 (drawsIn)                           |     6 |     4 | medium   |
| D30 | Revoked docking and floating permissions still apply to an active drag                                                   | packages/ui/src/components/ToolbarDock/dockPointer.ts:89 (barRun)                              |     6 |     5 | medium   |
| D31 | A layout update mid-drag makes the drop use stale row and slot indices                                                   | packages/ui/src/components/ToolbarDock/dockPointer.ts:90 (barRun)                              |     6 |     5 | medium   |
| D32 | A missed mouse release can dock the bar at a later hover location                                                        | packages/ui/src/components/ToolbarDock/dockPointer.ts:100 (barRun)                             |     6 |     3 | medium   |
| D33 | An empty side-dock strip steals drops onto a filled top dock                                                             | packages/ui/src/components/ToolbarDock/dockTear.ts:138 (tearStep)                              |     6 |     4 | medium   |
| D34 | Floating a toolbar inside a scaled dock changes its apparent position                                                    | packages/ui/src/components/ToolbarDock/dockTear.ts:47 (floatHere)                              |     6 |     4 | medium   |
| D35 | Drop marker can appear on a different wrapped line than the pointer                                                      | packages/ui/src/components/ToolbarDock/dockDrop.ts:176 (dropAt)                                |     6 |     5 | medium   |
| D36 | Resetting the layout prop can resurrect an already superseded move                                                       | packages/ui/src/components/ToolbarDock/useDockDrag.ts:77 (useDockDrag)                         |     6 |     5 | medium   |
| D37 | Floating stack ignores the documented priority of explicit negative z                                                    | packages/ui/src/components/ToolbarDock/layout.ts:83 (floatStack)                               |     6 |     3 | low      |
| D38 | The story offers a left dock that its History toolbar cannot enter                                                       | packages/ui/src/components/ToolbarDock/ToolbarDock.stories.tsx:23 (BARS)                       |     8 |     1 | low      |
| D39 | Removing the change callback midway through a drag still leaves a local move                                             | packages/ui/src/components/ToolbarDock/dockPointer.ts:108 (barRun)                             |     8 |     3 | medium   |
| D40 | Keyboard docking can move a floating bar ahead of a hidden start bar                                                     | packages/ui/src/components/ToolbarDock/useDockDrag.ts:111 (toggleFloat)                        |     8 |     3 | low      |
| D41 | Empty docks on perpendicular edges have overlapping drop strips at the corners, so a drop there can go to the wrong dock | packages/ui/src/components/ToolbarDock/dockTear.ts:121 (emptyDropAt)                           |     9 |     1 | low      |
| D42 | The first drag frame cannot drop onto an empty dock strip                                                                | packages/ui/src/components/ToolbarDock/dockPointer.ts:82 (barRun)                              |    10 |     1 | medium   |
| D43 | Scrolling between press and lift offsets the floating toolbar's placement                                                | packages/ui/src/components/ToolbarDock/dockPointer.ts:70 (barRun)                              |    10 |     1 | low      |
| D44 | A tall dock keeps a toolbar docked beyond the advertised tear distance                                                   | packages/ui/src/components/ToolbarDock/dockTear.ts:175 (tearStep)                              |    11 |     1 | medium   |
| D45 | Hiding a toolbar during a drag can change its saved placement                                                            | packages/ui/src/components/ToolbarDock/dockTear.ts:177 (tearStep)                              |    11 |     3 | medium   |
| D46 | An unrelated pointer click can be swallowed after a toolbar drag                                                         | packages/ui/src/components/ToolbarDock/dockPointer.ts:135 (barRun)                             |    11 |     3 | medium   |
| D47 | Floating toolbar descendants can paint above a toolbar with a higher stack order                                         | packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:67 (.floating)                   |    11 |     2 | medium   |
| D48 | Keyboard moves can focus a nested dock's handle                                                                          | packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)                         |    11 |     5 | medium   |
| D49 | Pointer drops miss dock rows in a vertically mirrored workspace                                                          | packages/ui/src/components/ToolbarDock/dockDrop.ts:167 (dropAt)                                |    11 |     1 | low      |
| D50 | The geometry harness gives a hidden toolbar a full pointer slot                                                          | packages/ui/src/components/ToolbarDock/testing/dockHarness.tsx:41 (box)                        |    11 |     1 | low      |
| D51 | A dock with no layout callback still offers active-looking move grips                                                    | packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:139 (ToolbarDock)                       |    12 |     1 | low      |
| D52 | Keyboard announcements can describe a move the controlled host rejected                                                  | packages/ui/src/components/ToolbarDock/useDockDrag.ts:140 (useDockDrag)                        |    12 |     1 | low      |
| D53 | Adjacent empty dock strips both claim the pointer coordinate at their shared boundary                                    | packages/ui/src/components/ToolbarDock/dockTear.ts:145 (emptyDropAt)                           |    12 |     1 | low      |
| D54 | The shared dock harness gives far-end bars start-packed geometry                                                         | packages/ui/src/components/ToolbarDock/testing/dockHarness.tsx:40 (box)                        |    12 |     1 | low      |
| D55 | Dragging across the tear threshold behaves differently under zoom                                                        | packages/ui/src/components/ToolbarDock/dockTear.ts:179 (tearStep)                              |    13 |     1 | medium   |
| D56 | A drag can relocate a toolbar back to its obsolete floating position                                                     | packages/ui/src/components/ToolbarDock/dockPointer.ts:116 (barRun)                             |    13 |     1 | medium   |
| D57 | A bar that loses float permission mid-drag stays floating until the pointer moves again                                  | packages/ui/src/components/ToolbarDock/dockPointer.ts:138 (barRun)                             |    13 |     2 | medium   |
| D58 | A drop marker can jump to an earlier wrap line                                                                           | packages/ui/src/components/ToolbarDock/dockDrop.ts:227 (rowMark)                               |    13 |     1 | low      |
| D59 | Unequal toolbar widths shift the drop boundary away from the middle of the open gap                                      | packages/ui/src/components/ToolbarDock/dockDrop.ts:185 (dropAt)                                |    13 |     2 | medium   |
| D60 | A mirrored dock reverses the meaning of a pointer insertion                                                              | packages/ui/src/components/ToolbarDock/dockDrop.ts:150 (measureDocks)                          |    14 |     1 | medium   |
| D61 | Empty-dock strips overlap in a short dock                                                                                | packages/ui/src/components/ToolbarDock/floatingLayer.tsx:59 (stripAt)                          |    14 |     2 | medium   |
| D62 | Repeating a keyboard move after a host reset produces no new live announcement                                           | packages/ui/src/components/ToolbarDock/useDockDrag.ts:140 (useDockDrag)                        |    14 |     1 | low      |
| D63 | A toolbar hidden in the DOM still creates a gap and a drop slot                                                          | packages/ui/src/components/ToolbarDock/dockDrop.ts:71 (isDrawn)                                |    14 |     1 | medium   |
| D64 | Floating placement can shrink the bar against the right edge                                                             | packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:67 (.floating)                   |    14 |     1 | medium   |
| D65 | Touch dragging a custom span handle can scroll instead of moving the toolbar                                             | packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:45 (.root)                       |    14 |     1 | medium   |
| D66 | A wrapped side row uses its dock's direction instead of its own to group its lines                                       | packages/ui/src/components/ToolbarDock/dockDrop.ts:144 (measureDocks)                          |    14 |     1 | low      |
| D67 | A torn-off toolbar snaps back to its source throughout a valid drop preview                                              | packages/ui/src/components/ToolbarDock/dockTear.ts:185 (tearStep)                              |    15 |     1 | medium   |
| D68 | Alt+Enter advertises a return to dock for a floating-only toolbar                                                        | packages/ui/src/components/ToolbarDock/dockContext.ts:51 (useDockHandle)                       |    15 |     1 | low      |
| D69 | The test harness makes every empty dock drop strip a point at the origin                                                 | packages/ui/src/components/ToolbarDock/testing/dockHarness.tsx:34 (box)                        |    15 |     1 | low      |
| D70 | Tearing a bar off a squeezed row lets neighboring bars shift under the pointer                                           | packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:87 (.hold)                       |    15 |     1 | medium   |
| D71 | Hidden toolbars in a same-origin iframe still count as drawn                                                             | packages/ui/src/components/ToolbarDock/dockDrop.ts:72 (isDrawn)                                |    15 |     1 | low      |
