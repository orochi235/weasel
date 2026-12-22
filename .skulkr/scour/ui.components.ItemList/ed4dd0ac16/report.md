# ui.components.ItemList: saturation

Repeated blind reviews of the area `ui.components.ItemList` (14 files, 1382 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D32 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report ui.components.ItemList` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       22 |  21 |       22 |  21 |   1 |       74.5 |   52.5 |    83.4% | $0.27 |    $0.01 |     2.4 |
|   3 | codex  |       16 |   5 |       27 |  15 |  11 |       33.8 |    6.8 |    21.6% | $0.30 |    $0.02 |     2.4 |
|   4 | codex  |       14 |   2 |       29 |  15 |   4 |       50.1 |   21.1 |    23.6% | $0.21 |    $0.03 |     1.7 |
|   5 | codex  |       16 |   1 |       30 |  12 |   7 |       38.2 |    8.2 |    13.3% | $0.25 |    $0.03 |     2.2 |
|   6 | codex  |        6 |   6 |       36 |  18 |   7 |       55.3 |   19.3 |    20.5% | $0.36 |    $0.04 |     2.1 |
|   7 | codex  |        7 |   5 |       41 |  21 |   9 |       62.0 |   21.0 |    22.1% | $0.38 |    $0.04 |     2.5 |
|   8 | codex  |        5 |   1 |       42 |  19 |  11 |       56.4 |   14.4 |    18.5% | $0.31 |    $0.05 |     1.3 |
|   9 | codex  |        7 |   2 |       44 |  20 |   9 |       63.8 |   19.8 |    18.9% | $0.36 |    $0.06 |     1.6 |
|  10 | codex  |       10 |   6 |       50 |  25 |  10 |       78.1 |   28.1 |    21.9% | $0.41 |    $0.06 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       20 |       42.5 |   22.5 |    33.3% |       – |
| all sources | Chao2     |        10 |       50 |       10.0 |   28.1 |    21.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                              | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Releasing a cut drag can revert changes made to other controlled cuts during the drag.                     | packages/ui/src/components/ItemList/cutDrag.tsx:75, :92                            |     1 |     5 | medium   |
| D2  | Horizontal lists draw the drop seam on the wrong edge                                                      | packages/ui/src/components/ItemList/ItemList.module.css:95 (.row[data-drop])       |     2 |     4 | medium   |
| D3  | Static cuts block native touch scrolling                                                                   | packages/ui/src/components/ItemList/CutBar.module.css:14 (.cut)                    |     2 |     4 | medium   |
| D4  | Dragging a horizontal cut in RTL reads the wrong gap                                                       | packages/ui/src/components/ItemList/listCuts.tsx:134 (useListCuts)                 |     2 |     4 | medium   |
| D5  | RTL arrows on grid controls move to the opposite row                                                       | packages/ui/src/components/ItemList/useRowInput.ts:79 (useRowInput)                |     2 |     4 | medium   |
| D6  | Editable cuts alone do not make rows keyboard reachable                                                    | packages/ui/src/components/ItemList/ItemList.tsx:132 (ItemList)                    |     2 |     4 | medium   |
| D7  | Deleting a cut can drop keyboard focus out of the list                                                     | packages/ui/src/components/ItemList/listCuts.tsx:95 (useListCuts)                  |     2 |     1 | medium   |
| D8  | A cut drag can commit after the list becomes read-only                                                     | packages/ui/src/components/ItemList/cutDrag.tsx:92 (Dispatch)                      |     2 |     4 | medium   |
| D9  | DOM measurement omits cuts and group headers                                                               | packages/ui/src/components/ItemList/domItemList.tsx:35 (domItemList.measure)       |     2 |     4 | medium   |
| D10 | DOM measurement treats a horizontal list as a column                                                       | packages/ui/src/components/ItemList/domItemList.tsx:35 (domItemList.measure)       |     2 |     4 | medium   |
| D11 | A nested fixed cut can drag an outer list's cut                                                            | packages/ui/src/components/ItemList/cutDrag.tsx:49 (slotAt)                        |     2 |     2 | medium   |
| D12 | Escape in an iframe fails to cancel a cut drag                                                             | packages/ui/src/components/ItemList/cutDrag.tsx:101 (Dispatch)                     |     2 |     2 | low      |
| D13 | A rejected keyboard edit can steal focus on a later render                                                 | packages/ui/src/components/ItemList/listCuts.tsx:99 (useListCuts)                  |     2 |     3 | medium   |
| D14 | Row IDs can collide with the list's separator and header keys                                              | packages/ui/src/components/ItemList/ItemList.tsx:205 (ItemList)                    |     2 |     4 | medium   |
| D15 | Holding a row description drops the consumer's description                                                 | packages/ui/src/components/ItemList/ItemList.tsx:225 (ItemList)                    |     2 |     1 | medium   |
| D16 | A conditional trailing control can turn a listbox into a grid without rendering a control                  | packages/ui/src/components/ItemList/ItemList.tsx:132 (ItemList)                    |     2 |     1 | medium   |
| D17 | Fixed cuts disappear in forced-colors mode                                                                 | packages/ui/src/components/ItemList/CutBar.module.css:54 (.line)                   |     2 |     2 | medium   |
| D18 | Forced colors hide the reorder drop seam                                                                   | packages/ui/src/components/ItemList/ItemList.module.css:95 (.row[data-drop])       |     2 |     1 | medium   |
| D19 | An empty cut label leaves a focusable separator unnamed                                                    | packages/ui/src/components/ItemList/CutBar.tsx:74 (CutBar)                         |     2 |     2 | low      |
| D20 | Clicks in portaled trailing controls activate the row                                                      | packages/ui/src/components/ItemList/useRowInput.ts:92 (useRowInput)                |     2 |     1 | medium   |
| D21 | A disabled grid can retain a tab stop on the row itself                                                    | packages/ui/src/components/ItemList/ItemList.tsx:219 (ItemList)                    |     2 |     1 | low      |
| D22 | Empty lists drop the consumer's accessible description                                                     | packages/ui/src/components/ItemList/ItemList.tsx:174 (ItemList)                    |     2 |     2 | medium   |
| D23 | Enabling editable cuts suppresses ordinary row clicks.                                                     | packages/ui/src/components/ItemList/cutDrag.tsx:116 (Dispatch)                     |     3 |     1 | high     |
| D24 | Cut dragging maps live row positions to the pre-drag row order.                                            | packages/ui/src/components/ItemList/cutDrag.tsx:81 (Dispatch action follow)        |     3 |     1 | medium   |
| D25 | Cut drag hit testing fails inside a shadow root.                                                           | packages/ui/src/components/ItemList/cutDrag.tsx:48 (slotAt)                        |     3 |     2 | low      |
| D26 | Group header state stays with its ordinal position when its group moves.                                   | packages/ui/src/components/ItemList/listCuts.tsx:127 (before)                      |     3 |     1 | low      |
| D27 | Interactive cuts render outside the grid's declared accessibility structure.                               | packages/ui/src/components/ItemList/ItemList.tsx:203 (ItemList)                    |     3 |     2 | medium   |
| D28 | Deleting a cut during its active drag can fail to report the deletion and allow the drag to commit a move. | packages/ui/src/components/ItemList/listCuts.tsx:90 (useListCuts)                  |     4 |     1 | medium   |
| D29 | A class supplied through containerProps or rowProps overrides the list's built-in styling.                 | packages/ui/src/components/ItemList/ItemList.tsx:186 (ItemList)                    |     4 |     1 | medium   |
| D30 | A read-only cut is announced as adjustable.                                                                | packages/ui/src/components/ItemList/CutBar.tsx:73 (CutBar)                         |     5 |     1 | medium   |
| D31 | A cut whose anchor row disappears mid-drag can resume an obsolete drag                                     | packages/ui/src/components/ItemList/cutDragSession.ts:59 (startCutDrag)            |     6 |     4 | medium   |
| D32 | A deferred keyboard move can drop focus from the cut                                                       | packages/ui/src/components/ItemList/listCuts.tsx:92 (useListCuts)                  |     6 |     5 | medium   |
| D33 | A horizontal list clips its leading drop marker at the scrollport edge                                     | packages/ui/src/components/ItemList/ItemList.module.css:103                        |     6 |     3 | medium   |
| D34 | A nested grid's controls can be mistaken for the outer row's controls                                      | packages/ui/src/components/ItemList/useRowInput.ts:71 (useRowInput)                |     6 |     2 | medium   |
| D35 | Suppressing the empty placeholder still reserves a text line in measurement                                | packages/ui/src/components/ItemList/domItemList.tsx:36 (itemListFaceOf)            |     6 |     1 | low      |
| D36 | A keyboard move back to the saved gap leaves the cut at its drag preview                                   | packages/ui/src/components/ItemList/listCuts.tsx:120 (useListCuts)                 |     6 |     2 | medium   |
| D37 | A list configured only for keyboard reordering has no keyboard entry point                                 | packages/ui/src/components/ItemList/ItemList.tsx:136 (ItemList)                    |     7 |     2 | medium   |
| D38 | Appearance of the first fixed cut can eject keyboard focus from its row                                    | packages/ui/src/components/ItemList/ItemList.tsx:237 (ItemList)                    |     7 |     1 | medium   |
| D39 | A drag preview keeps an obsolete numeric gap after rows change mid-drag                                    | packages/ui/src/components/ItemList/cutDragSession.ts:82 (startCutDrag.sync)       |     7 |     4 | medium   |
| D40 | A vertical list's rotated grip occupies the wrong layout box                                               | packages/ui/src/components/ItemList/CutBar.module.css:52 (.grip)                   |     7 |     1 | low      |
| D41 | Explicit line breaks in an empty message disappear during measurement                                      | packages/ui/src/components/ItemList/domItemList.tsx:36 (itemListFaceOf)            |     7 |     1 | low      |
| D42 | Moving a cut to or from the list end remounts its group header                                             | packages/ui/src/components/ItemList/ItemList.tsx:243 (ItemList)                    |     8 |     1 | medium   |
| D43 | A row focus handler cannot veto the list's focus bookkeeping                                               | packages/ui/src/components/ItemList/useRowInput.ts:102 (onFocus)                   |     9 |     1 | low      |
| D44 | Disabled selected rows lose the forced-colors text color                                                   | packages/ui/src/components/ItemList/ItemList.module.css:144 (disabled row color)   |     9 |     1 | medium   |
| D45 | A second touch can replace the first cut drag's preview                                                    | packages/ui/src/components/ItemList/cutDrag.tsx:39 (CutDragger)                    |    10 |     1 | medium   |
| D46 | A held grid loses the disabled state and its reason on the grid itself                                     | packages/ui/src/components/ItemList/ItemList.tsx:196 (ItemList)                    |    10 |     1 | low      |
| D47 | Horizontal drop indicator points to the opposite edge under CSS direction                                  | packages/ui/src/components/ItemList/ItemList.module.css:105 (horizontal drop seam) |    10 |     1 | medium   |
| D48 | Empty lists omit their documented overlay                                                                  | packages/ui/src/components/ItemList/ItemList.tsx:174 (ItemList)                    |    10 |     1 | low      |
| D49 | Clicking a nested cut can activate its enclosing row                                                       | packages/ui/src/components/ItemList/useRowInput.ts:94 (useRowInput)                |    10 |     1 | medium   |
| D50 | A blank cut label changes the DOM separator but leaves its measurement unchanged                           | packages/ui/src/components/ItemList/CutBar.tsx:63 (CutBar)                         |    10 |     1 | low      |
