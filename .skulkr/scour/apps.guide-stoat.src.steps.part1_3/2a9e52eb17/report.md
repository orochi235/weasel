# apps.guide-stoat.src.steps.part1_3: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part1_3` (18 files, 1027 lines) at the frozen commit
`2a9e52eb17`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.35, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.35. `skulkr scour report apps.guide-stoat.src.steps.part1_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       12 |  12 |       12 |  12 |   0 |          – |      – |        – | $0.23 |    $0.02 |     1.8 |
|   2 | codex  |        5 |   0 |       12 |   6 |   6 |       13.5 |    1.5 |    11.1% | $0.32 |    $0.05 |     1.5 |
|   3 | codex  |        7 |   1 |       13 |   6 |   2 |       19.0 |    6.0 |    18.0% | $0.42 |    $0.07 |     2.1 |
|   4 | codex  |        7 |   2 |       15 |   8 |   2 |       27.0 |   12.0 |    21.4% | $0.29 |    $0.08 |     1.2 |
|   5 | codex  |        5 |   0 |       15 |   7 |   3 |       21.5 |    6.5 |    15.6% | $0.38 |    $0.11 |     1.7 |
|   6 | codex  |        6 |   5 |       21 |  13 |   3 |       44.5 |   23.5 |    27.7% | $1.03 |    $0.13 |     5.6 |
|   7 | codex  |        5 |   3 |       24 |  14 |   5 |       40.8 |   16.8 |    26.1% | $0.98 |    $0.15 |     4.8 |
|   8 | codex  |        7 |   2 |       26 |  12 |   8 |       33.9 |    7.9 |    18.3% | $1.13 |    $0.18 |     5.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       11 |       12.7 |    1.7 |    13.9% |       – |
| all sources | Chao2     |         8 |       26 |        8.0 |    7.9 |    18.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                  | where                                                                        | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Grouping can make Delete box remove an older box                                                                        | apps/guide-stoat/src/steps/08-selection/edits.ts:46 (deleteBox)              |     1 |     5 | medium   |
| D2  | Add box can place a new box on an occupied slot                                                                         | apps/guide-stoat/src/steps/08-selection/edits.ts:28 (addBox)                 |     1 |     4 | medium   |
| D3  | A second touch can erase the first box's drag                                                                           | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:39 (BoxHandle)      |     1 |     5 | medium   |
| D4  | Hidden boxes still intercept canvas drags                                                                               | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:91 (BoxHandles)     |     1 |     1 | medium   |
| D5  | A positive horizontal gap can pick a stub longer than the gap                                                           | apps/guide-stoat/src/steps/33-routing-lab/route.ts:98 (route)                |     1 |     5 | medium   |
| D6  | Auto stub values can exceed the range a reader can pin                                                                  | apps/guide-stoat/src/steps/33-routing-lab/config.ts:19 (routingConfig)       |     1 |     1 | low      |
| D7  | Scene links ignore box rotation                                                                                         | apps/guide-stoat/src/steps/33-routing-lab/routingScene.ts:23 (routeOf)       |     1 |     2 | medium   |
| D8  | Scene trials request automatic value quotes without supplying them                                                      | apps/guide-stoat/src/steps/33-routing-lab/sceneInstrument.tsx:15 (SceneBody) |     1 |     1 | low      |
| D9  | The left pane can consume the right pane's entire drawable width                                                        | apps/guide-stoat/src/steps/37-views/Views.css:30 (.views-pane--left)         |     1 |     5 | medium   |
| D10 | Returning a setting to Auto can leave its quote blank                                                                   | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:86 (BoxHandles)     |     1 |     2 | medium   |
| D11 | Clicking a box handle does not focus it for arrow-key movement                                                          | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:38 (BoxHandle)      |     1 |     1 | low      |
| D12 | An elbow pinned away from an aligned destination doubles back through its source                                        | apps/guide-stoat/src/steps/33-routing-lab/route.ts:110 (route)               |     1 |     2 | medium   |
| D13 | Arrow keys settle an in-flight pointer drag and their movement can be lost                                              | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:65 (BoxHandle)      |     3 |     1 | low      |
| D14 | Path readout reports group-local coordinates as world coordinates                                                       | apps/guide-stoat/src/steps/24-paths/PathReadout.tsx:26 (PathReadout)         |     4 |     1 | medium   |
| D15 | An oversized pinned stub makes an elbow enter the destination through its body                                          | apps/guide-stoat/src/steps/33-routing-lab/route.ts:110 (route)               |     4 |     1 | medium   |
| D16 | The second view runs out of canvas when the split exceeds the available width                                           | apps/guide-stoat/src/steps/37-views/Views.tsx:22 (SPLIT)                     |     – |     0 | medium   |
| D17 | Deleting an added box can make the next box overlap an occupied slot                                                    | apps/guide-stoat/src/steps/11-save/edits.ts:30 (addBox)                      |     – |     0 | medium   |
| D18 | The Start color slider reports blue for fills outside its palette                                                       | apps/guide-stoat/src/steps/11-save/Stoat.tsx:193 (StoatEditor)               |     – |     0 | medium   |
| D19 | Start's color control remains enabled after Start is deleted                                                            | apps/guide-stoat/src/steps/11-save/Stoat.tsx:190 (StoatEditor)               |     – |     0 | low      |
| D20 | Duplicating opening boxes can disable Add box while the whole row is empty                                              | apps/guide-stoat/src/steps/11-save/edits.ts:24 (addedBoxesOf)                |     – |     0 | medium   |
| D21 | Locking the boxes layer leaves Add box enabled                                                                          | apps/guide-stoat/src/steps/11-save/Stoat.tsx:138 (StoatEditor)               |     – |     0 | medium   |
| D22 | Moving or turning a locked group invokes a forbidden pose edit                                                          | apps/guide-stoat/src/steps/11-save/commands.ts:35 (commandsOf)               |     – |     0 | medium   |
| D23 | The Start color slider attempts to recolor a locked box                                                                 | apps/guide-stoat/src/steps/11-save/Stoat.tsx:194 (StoatEditor)               |     – |     0 | medium   |
| D24 | Recolor attempts to write locked boxes                                                                                  | apps/guide-stoat/src/steps/11-save/edits.ts:47 (recolor)                     |     – |     0 | medium   |
| D25 | One Alt-click in Paint order creates multiple undo steps                                                                | apps/guide-stoat/src/steps/11-save/TreePanel.tsx:43 (TreePanel)              |     – |     0 | medium   |
| D26 | A history restore error reports a failed open after replacing the document                                              | apps/guide-stoat/src/steps/11-save/file.ts:24 (openFromFile)                 |     – |     0 | medium   |
| D27 | History keeps showing the previous document's last step after Open                                                      | apps/guide-stoat/src/steps/11-save/HistoryPanel.tsx:15 (HistoryPanel)        |     – |     0 | low      |
| D28 | Boxes at depth four lose all indentation                                                                                | apps/guide-stoat/src/steps/11-save/Stoat.css:85 (.stoat-list)                |     – |     0 | low      |
| D29 | Open can replace the current scene with data Stoat cannot render                                                        | apps/guide-stoat/src/steps/11-save/file.ts:29 (openFromFile)                 |     6 |     2 | medium   |
| D30 | An earlier Open that finishes late can overwrite a later Open                                                           | apps/guide-stoat/src/steps/11-save/file.ts:29 (openFromFile)                 |     – |     0 | medium   |
| D31 | Save can persist a slider preview without its undo entry                                                                | apps/guide-stoat/src/steps/11-save/file.ts:18 (saveToFile)                   |     – |     0 | medium   |
| D32 | Rounded boxes register their empty corners as hits                                                                      | apps/guide-stoat/src/steps/11-save/drawBox.ts:45 (BOX_PAINTER)               |     – |     0 | low      |
| D33 | The color slider changes scale during a drag that starts from a custom fill                                             | apps/guide-stoat/src/steps/11-save/Stoat.tsx:209 (StoatEditor)               |     – |     0 | medium   |
| D34 | A narrow frame puts the sidebar offscreen                                                                               | apps/guide-stoat/src/steps/11-save/Stoat.css:22 (.stoat-stage)               |     – |     0 | medium   |
| D35 | Move group and Turn group move locked members of the group                                                              | apps/guide-stoat/src/steps/11-save/commands.ts:37 (canPoseGroup)             |     – |     0 | medium   |
| D36 | Add box stays enabled when the loaded scene has no boxes layer                                                          | apps/guide-stoat/src/steps/11-save/edits.ts:32 (canAddBox)                   |     – |     0 | medium   |
| D37 | A node ID starting with a colon-delimited layer prefix aliases a layer control in the tree panel                        | apps/guide-stoat/src/steps/11-save/TreePanel.tsx:46 (TreePanel)              |     – |     0 | low      |
| D38 | Older Stoat saves lose their occupied Add box slots, so nextSlot does not count boxes loaded from them as taking a slot | apps/guide-stoat/src/steps/11-save/edits.ts:29 (nextSlot)                    |     – |     0 | medium   |
| D39 | Adding a box after deleting an earlier one overlaps a surviving box                                                     | apps/guide-stoat/src/steps/12-gestures/edits.ts:30 (addBox)                  |     – |     0 | medium   |
| D40 | The Start color slider offers an edit after Start is deleted                                                            | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:183 (StoatEditor)           |     – |     0 | low      |
| D41 | The Start color slider reports blue for off-palette fills                                                               | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:186 (StoatEditor)           |     – |     0 | medium   |
| D42 | Move group and Turn group remain enabled for a locked group                                                             | apps/guide-stoat/src/steps/12-gestures/commands.ts:35 (commandsOf)           |     – |     0 | medium   |
| D43 | Add box remains enabled when the destination layer is locked                                                            | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:131 (StoatEditor)           |     – |     0 | medium   |
| D44 | The Start color slider attempts to edit a locked box                                                                    | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:187 (StoatEditor)           |     – |     0 | medium   |
| D45 | Recolor includes locked boxes in its write batch                                                                        | apps/guide-stoat/src/steps/12-gestures/edits.ts:52 (recolor)                 |     – |     0 | medium   |
| D46 | The layout forces the sidebar outside a narrow frame                                                                    | apps/guide-stoat/src/steps/12-gestures/Stoat.css:53 (.stoat-body)            |     – |     0 | medium   |
| D47 | Duplicating an opening box consumes an Add box slot                                                                     | apps/guide-stoat/src/steps/12-gestures/edits.ts:24 (addedBoxesOf)            |     – |     0 | medium   |
| D48 | Replacing the canvas handle reuses keys still held by the gesture log                                                   | apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx:49 (GestureLog)        |     – |     0 | low      |
| D49 | Deeply nested box rows lose all indentation                                                                             | apps/guide-stoat/src/steps/12-gestures/Stoat.css:75 (.stoat-list)            |     – |     0 | low      |
| D50 | Short editor frames can hide the gesture log                                                                            | apps/guide-stoat/src/steps/12-gestures/Stoat.css:91 (.stoat-main)            |     – |     0 | medium   |
| D51 | The color slider changes its scale during the same drag                                                                 | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:207 (StoatEditor)           |     – |     0 | low      |
| D52 | The history readout retains an undo from the previous document                                                          | apps/guide-stoat/src/steps/12-gestures/HistoryPanel.tsx:15 (HistoryPanel)    |     – |     0 | low      |
| D53 | The canvas stops fitting the page once the sidebar clips its viewport                                                   | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:235 (StoatEditor)           |     – |     0 | medium   |
| D54 | Activating a locked or hidden box row clears a valid selection                                                          | apps/guide-stoat/src/steps/12-gestures/SelectionList.tsx:40 (SelectionList)  |     – |     0 | medium   |
| D55 | Wildcard drag queries miss secondary and middle drags                                                                   | apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx:28 (readRoute)         |     – |     0 | medium   |
| D56 | Earlier file reads can overwrite a more recent Open                                                                     | apps/guide-stoat/src/steps/12-gestures/commands.ts:52 (commandsOf)           |     – |     0 | medium   |
| D57 | The canvas caption can extend the stage's scrollable area                                                               | apps/guide-stoat/src/steps/12-gestures/Stoat.css:31 (.stoat-stage)           |     – |     0 | low      |
| D58 | Paint stays enabled for a selection that contains only locked boxes                                                     | apps/guide-stoat/src/steps/12-gestures/paint.ts:35 (paintAction)             |     – |     0 | medium   |
| D59 | Open can replace the scene and then report that it failed                                                               | apps/guide-stoat/src/steps/12-gestures/file.ts:24 (openFromFile)             |     – |     0 | medium   |
| D60 | Opening another Weasel document can load data the Stoat panels cannot read                                              | apps/guide-stoat/src/steps/12-gestures/file.ts:23 (openFromFile)             |     – |     0 | high     |
| D61 | The gesture log drops multitouch movement updates                                                                       | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:44 (watchGestures)   |     – |     0 | medium   |
| D62 | Releasing a mouse press outside the canvas leaves the gesture log tracking it                                           | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:50 (watchGestures)   |     – |     0 | medium   |
| D63 | A two-finger gesture is counted twice when the first finger lifts                                                       | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:38 (watchGestures)   |     – |     0 | low      |
| D64 | The gesture log drops bindable modifier-key presses                                                                     | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:83 (watchGestures)   |     – |     0 | low      |
| D65 | The gesture watcher keeps a pending press after the canvas window loses focus                                           | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:65 (watchGestures)   |     – |     0 | low      |
| D66 | Keyboard context menus are absent from the gesture log                                                                  | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:65 (watchGestures)   |     – |     0 | low      |
| D67 | Returning the color slider to the outside-palette stop leaves the wrong live preview                                    | apps/guide-stoat/src/steps/11-save/Stoat.tsx:165 (previewColor)              |     6 |     1 | medium   |
| D68 | Open calls the loaded callback before restoring the saved history                                                       | apps/guide-stoat/src/steps/11-save/file.ts:48 (openFromFile)                 |     6 |     1 | low      |
| D69 | Save can export an uncommitted color preview without its undo entry                                                     | apps/guide-stoat/src/steps/12-gestures/file.ts:17 (saveToFile)               |     6 |     3 | medium   |
| D70 | The sidebar can take the canvas's entire width                                                                          | apps/guide-stoat/src/steps/11-save/Stoat.tsx:155 (StoatEditor)               |     6 |     2 | medium   |
| D71 | A missed pointer release lets the gesture log report a drag with no button held                                         | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:94 (watchGestures)   |     6 |     2 | low      |
| D72 | Canceling a color drag can undo a separate toolbar command                                                              | apps/guide-stoat/src/steps/11-save/Stoat.tsx:168 (previewColor)              |     7 |     2 | medium   |
| D73 | Zoom out can enlarge the page after Fit page                                                                            | apps/guide-stoat/src/steps/12-gestures/commands.ts:61 (zoomBy)               |     7 |     2 | medium   |
| D74 | An unnamed keyboard context menu can be mistaken for a recent right-click                                               | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:77 (fromPress)       |     7 |     1 | low      |
| D75 | The route log merges distinct dead-key shortcuts and matches only the last one                                          | apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx:57 (GestureLog)        |     8 |     1 | low      |
| D76 | Group accepts a backdrop selection that the scene cannot reparent                                                       | apps/guide-stoat/src/steps/08-selection/groups.ts:12 (groupMembersOf)        |     8 |     1 | low      |
