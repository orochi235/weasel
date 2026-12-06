# ui.components.ItemList: saturation

Repeated blind reviews of the area `ui.components.ItemList` (12 files, 1382 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.91, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.08. `skulkr scour report ui.components.ItemList` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       30 |       38.2 |    8.2 |    13.3% |       – |
| all sources | Chao2     |         5 |       30 |        5.0 |    8.2 |    13.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Releasing a cut drag can revert changes made to other controlled cuts during the drag.                     | packages/ui/src/components/ItemList/cutDrag.tsx:75, :92                      |     1 |     5 | medium   |
| D2  | Horizontal lists draw the drop seam on the wrong edge                                                      | packages/ui/src/components/ItemList/ItemList.module.css:95 (.row[data-drop]) |     2 |     4 | medium   |
| D3  | Static cuts block native touch scrolling                                                                   | packages/ui/src/components/ItemList/CutBar.module.css:14 (.cut)              |     2 |     4 | medium   |
| D4  | Dragging a horizontal cut in RTL reads the wrong gap                                                       | packages/ui/src/components/ItemList/listCuts.tsx:134 (useListCuts)           |     2 |     4 | medium   |
| D5  | RTL arrows on grid controls move to the opposite row                                                       | packages/ui/src/components/ItemList/useRowInput.ts:79 (useRowInput)          |     2 |     4 | medium   |
| D6  | Editable cuts alone do not make rows keyboard reachable                                                    | packages/ui/src/components/ItemList/ItemList.tsx:132 (ItemList)              |     2 |     4 | medium   |
| D7  | Deleting a cut can drop keyboard focus out of the list                                                     | packages/ui/src/components/ItemList/listCuts.tsx:95 (useListCuts)            |     2 |     1 | medium   |
| D8  | A cut drag can commit after the list becomes read-only                                                     | packages/ui/src/components/ItemList/cutDrag.tsx:92 (Dispatch)                |     2 |     4 | medium   |
| D9  | DOM measurement omits cuts and group headers                                                               | packages/ui/src/components/ItemList/domItemList.tsx:35 (domItemList.measure) |     2 |     4 | medium   |
| D10 | DOM measurement treats a horizontal list as a column                                                       | packages/ui/src/components/ItemList/domItemList.tsx:35 (domItemList.measure) |     2 |     4 | medium   |
| D11 | A nested fixed cut can drag an outer list's cut                                                            | packages/ui/src/components/ItemList/cutDrag.tsx:49 (slotAt)                  |     2 |     2 | medium   |
| D12 | Escape in an iframe fails to cancel a cut drag                                                             | packages/ui/src/components/ItemList/cutDrag.tsx:101 (Dispatch)               |     2 |     2 | low      |
| D13 | A rejected keyboard edit can steal focus on a later render                                                 | packages/ui/src/components/ItemList/listCuts.tsx:99 (useListCuts)            |     2 |     3 | medium   |
| D14 | Row IDs can collide with the list's separator and header keys                                              | packages/ui/src/components/ItemList/ItemList.tsx:205 (ItemList)              |     2 |     4 | medium   |
| D15 | Holding a row description drops the consumer's description                                                 | packages/ui/src/components/ItemList/ItemList.tsx:225 (ItemList)              |     2 |     1 | medium   |
| D16 | A conditional trailing control can turn a listbox into a grid without rendering a control                  | packages/ui/src/components/ItemList/ItemList.tsx:132 (ItemList)              |     2 |     1 | medium   |
| D17 | Fixed cuts disappear in forced-colors mode                                                                 | packages/ui/src/components/ItemList/CutBar.module.css:54 (.line)             |     2 |     2 | medium   |
| D18 | Forced colors hide the reorder drop seam                                                                   | packages/ui/src/components/ItemList/ItemList.module.css:95 (.row[data-drop]) |     2 |     1 | medium   |
| D19 | An empty cut label leaves a focusable separator unnamed                                                    | packages/ui/src/components/ItemList/CutBar.tsx:74 (CutBar)                   |     2 |     2 | low      |
| D20 | Clicks in portaled trailing controls activate the row                                                      | packages/ui/src/components/ItemList/useRowInput.ts:92 (useRowInput)          |     2 |     1 | medium   |
| D21 | A disabled grid can retain a tab stop on the row itself                                                    | packages/ui/src/components/ItemList/ItemList.tsx:219 (ItemList)              |     2 |     1 | low      |
| D22 | Empty lists drop the consumer's accessible description                                                     | packages/ui/src/components/ItemList/ItemList.tsx:174 (ItemList)              |     2 |     2 | medium   |
| D23 | Enabling editable cuts suppresses ordinary row clicks.                                                     | packages/ui/src/components/ItemList/cutDrag.tsx:116 (Dispatch)               |     3 |     1 | high     |
| D24 | Cut dragging maps live row positions to the pre-drag row order.                                            | packages/ui/src/components/ItemList/cutDrag.tsx:81 (Dispatch action follow)  |     3 |     1 | medium   |
| D25 | Cut drag hit testing fails inside a shadow root.                                                           | packages/ui/src/components/ItemList/cutDrag.tsx:48 (slotAt)                  |     3 |     2 | low      |
| D26 | Group header state stays with its ordinal position when its group moves.                                   | packages/ui/src/components/ItemList/listCuts.tsx:127 (before)                |     3 |     1 | low      |
| D27 | Interactive cuts render outside the grid's declared accessibility structure.                               | packages/ui/src/components/ItemList/ItemList.tsx:203 (ItemList)              |     3 |     2 | medium   |
| D28 | Deleting a cut during its active drag can fail to report the deletion and allow the drag to commit a move. | packages/ui/src/components/ItemList/listCuts.tsx:90 (useListCuts)            |     4 |     1 | medium   |
| D29 | A class supplied through containerProps or rowProps overrides the list's built-in styling.                 | packages/ui/src/components/ItemList/ItemList.tsx:186 (ItemList)              |     4 |     1 | medium   |
| D30 | A read-only cut is announced as adjustable.                                                                | packages/ui/src/components/ItemList/CutBar.tsx:73 (CutBar)                   |     5 |     1 | medium   |
