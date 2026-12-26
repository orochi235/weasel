# apps.guide-stoat.src.steps.part2_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part2_2` (24 files, 2192 lines) at the frozen commit
`963a8f1e80`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D77 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.40. `skulkr scour report apps.guide-stoat.src.steps.part2_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   6 |        8 |   8 |   0 |          – |      – |        – | $0.72 |    $0.09 |     3.2 |
|   2 | codex  |        8 |   5 |       13 |  10 |   3 |       21.3 |    8.3 |    39.1% | $0.86 |    $0.12 |     4.7 |
|   3 | codex  |        8 |   1 |       14 |   8 |   3 |       21.1 |    7.1 |    25.3% | $0.74 |    $0.17 |     4.0 |
|   4 | codex  |       11 |   2 |       16 |   7 |   3 |       22.1 |    6.1 |    16.0% | $0.77 |    $0.19 |     4.0 |
|   5 | codex  |       11 |   3 |       20 |   9 |   4 |       28.1 |    8.1 |    16.0% | $0.84 |    $0.20 |     3.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        10 |       20 |       29.1 |    9.1 |    17.8% |       – |
| all sources | Chao2     |        10 |       20 |        5.0 |    9.1 |    17.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                            | where                                                                            | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Nested selection rows lose indentation after three ancestors                                      | apps/guide-stoat/src/steps/15-keys/Stoat.css:85 (selection list depth rules)     |     – |     0 | low      |
| D2  | Add box reuses an occupied slot after deleting an earlier box                                     | apps/guide-stoat/src/steps/15-keys/edits.ts:30 (addBox)                          |     – |     0 | medium   |
| D3  | Duplicating opening boxes consumes Add box capacity                                               | apps/guide-stoat/src/steps/15-keys/edits.ts:25 (addedBoxesOf)                    |     – |     0 | medium   |
| D4  | Start's color slider still accepts input when Start is locked or deleted                          | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:213 (StoatEditor)                   |     – |     0 | medium   |
| D5  | Group commands remain enabled for a locked group                                                  | apps/guide-stoat/src/steps/15-keys/commands.ts:35 (commandsOf)                   |     – |     0 | medium   |
| D6  | One Paint order solo action requires multiple undos                                               | apps/guide-stoat/src/steps/15-keys/TreePanel.tsx:42 (TreePanel)                  |     – |     0 | medium   |
| D7  | Opening a document can replace the scene and then report that Open failed                         | apps/guide-stoat/src/steps/15-keys/file.ts:24 (openFromFile)                     |     – |     0 | medium   |
| D8  | Open accepts incompatible node payloads into Stoat's scene                                        | apps/guide-stoat/src/steps/15-keys/file.ts:23 (openFromFile)                     |     1 |     2 | medium   |
| D9  | The overview canvas lacks the move and resize bindings promised for it                            | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:287 (StoatEditor)                   |     – |     0 | medium   |
| D10 | The default sidebar extends past the guide's configured frame                                     | apps/guide-stoat/src/steps/15-keys/Stoat.css:53 (.stoat-body)                    |     – |     0 | medium   |
| D11 | Start's color slider announces blue when Start's fill is a gradient                               | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:215 (StoatEditor)                   |     – |     0 | low      |
| D12 | Own move sends children of a turned group in the wrong direction                                  | apps/guide-stoat/src/steps/15-keys/move.ts:26 (movedPose)                        |     – |     0 | medium   |
| D13 | Resizing a box leaves its label centered in the old rectangle                                     | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:99 (label)                          |     5 |     1 | medium   |
| D14 | Panning the page caption off the right edge creates scrollable space                              | apps/guide-stoat/src/steps/15-keys/Stoat.css:29 (.stoat-stage)                   |     – |     0 | low      |
| D15 | Recolor throws and rolls back when any box is locked                                              | apps/guide-stoat/src/steps/15-keys/edits.ts:49 (recolor)                         |     – |     0 | medium   |
| D16 | Add box stays available on a locked boxes layer                                                   | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:155 (addBoxAction)                  |     – |     0 | medium   |
| D17 | Opening another file leaves the old document's last history step on screen                        | apps/guide-stoat/src/steps/15-keys/HistoryPanel.tsx:14 (HistoryPanel)            |     – |     0 | low      |
| D18 | A short editor frame can leave the dispatch log with no visible height                            | apps/guide-stoat/src/steps/15-keys/Stoat.css:23 (.stoat-stage)                   |     – |     0 | medium   |
| D19 | A box locked during a custom drag still receives a pose write on release                          | apps/guide-stoat/src/steps/15-keys/move.ts:47 (moveBoxesAction)                  |     – |     0 | medium   |
| D20 | A narrow canvas makes part of the fitted page unreachable without scrolling                       | apps/guide-stoat/src/steps/15-keys/Stoat.css:28 (.stoat-stage)                   |     – |     0 | medium   |
| D21 | Custom Move can commit against a parent transform that changed during the drag                    | apps/guide-stoat/src/steps/15-keys/move.ts:24 (moveBoxesAction)                  |     – |     0 | medium   |
| D22 | Custom Move attempts to write selections that are already locked                                  | apps/guide-stoat/src/steps/15-keys/move.ts:21 (moveBoxesAction)                  |     – |     0 | medium   |
| D23 | Boxes' own move applies the drag twice to selected descendants of a selected group                | apps/guide-stoat/src/steps/15-keys/move.ts:47 (moveBoxesAction)                  |     3 |     1 | medium   |
| D24 | Color cancellation can undo a separate layer edit                                                 | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:190 (previewColor)                  |     – |     0 | medium   |
| D25 | Fourth-level descendants lose all indentation in the Boxes list                                   | apps/guide-stoat/src/steps/17-presets/Stoat.css:85 (.stoat-list)                 |     – |     0 | low      |
| D26 | Move Group and Turn Group remain enabled for a locked group                                       | apps/guide-stoat/src/steps/17-presets/commands.ts:35 (commandsOf)                |     – |     0 | medium   |
| D27 | The Start color slider attempts to edit a locked box                                              | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:200 (StoatEditor)                |     – |     0 | medium   |
| D28 | The Start color slider reports blue when Start has a gradient                                     | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:199 (StoatEditor)                |     – |     0 | medium   |
| D29 | Add Box stays enabled when its destination layer is locked                                        | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:142 (StoatEditor)                |     – |     0 | medium   |
| D30 | The overview allows resizes forbidden on the main canvas                                          | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:262 (StoatEditor)                |     – |     0 | medium   |
| D31 | Failed history restoration reports that Open failed after replacing the scene                     | apps/guide-stoat/src/steps/17-presets/file.ts:24 (openFromFile)                  |     – |     0 | medium   |
| D32 | Resizing a box leaves its label at the old center                                                 | apps/guide-stoat/src/steps/17-presets/drawBox.ts:68 (LABEL_PAINTER.paint)        |     – |     0 | medium   |
| D33 | A single Show Only or Lock Only click creates several undo steps                                  | apps/guide-stoat/src/steps/17-presets/TreePanel.tsx:42 (TreePanel)               |     – |     0 | medium   |
| D34 | The dispatch log discards the first dispatch when switching canvas scopes                         | apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx:80 (DispatchLog)           |     – |     0 | low      |
| D35 | Start's color slider remains enabled after Start is deleted                                       | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:196 (StoatEditor)                |     – |     0 | low      |
| D36 | Canceling a color drag can leave an undo entry and merge it with the next drag                    | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:200 (StoatEditor)                |     – |     0 | medium   |
| D37 | A slower first Open can replace a document chosen later                                           | apps/guide-stoat/src/steps/17-presets/file.ts:24 (openFromFile)                  |     – |     0 | medium   |
| D38 | The sidebar can be resized narrower than its fixed overview canvas                                | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:72 (SIDE)                        |     – |     0 | low      |
| D39 | Open accepts scene documents whose data Stoat cannot render                                       | apps/guide-stoat/src/steps/17-presets/file.ts:29 (openFromFile)                  |     – |     0 | medium   |
| D40 | Narrow frames push the panels outside the editor                                                  | apps/guide-stoat/src/steps/17-presets/Stoat.css:49 (.stoat-body)                 |     – |     0 | medium   |
| D41 | Draw box ignores the active insertion container                                                   | apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx:24 (BoxInsert)               |     – |     0 | medium   |
| D42 | Activating a hidden or locked box row in the selection list clears the current selection          | apps/guide-stoat/src/steps/17-presets/SelectionList.tsx:40 (SelectionList)       |     – |     0 | medium   |
| D43 | Drawing a box while the boxes layer is locked throws at release                                   | apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx:17 (BoxInsert)               |     – |     0 | medium   |
| D44 | Start’s color control reports blue for a gradient or an absent box                                | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:233 (StoatEditor)                |     – |     0 | low      |
| D45 | Open accepts scene files whose node data Stoat cannot render                                      | apps/guide-stoat/src/steps/22-editing/file.ts:29 (openFromFile)                  |     – |     0 | high     |
| D46 | Clicking a hidden or locked box row clears an unrelated selection                                 | apps/guide-stoat/src/steps/22-editing/SelectionList.tsx:40 (SelectionList)       |     – |     0 | medium   |
| D47 | Add box advertises availability on a locked layer                                                 | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:173 (StoatEditor)                |     – |     0 | medium   |
| D48 | Recolor attempts to write locked boxes                                                            | apps/guide-stoat/src/steps/22-editing/edits.ts:49 (recolor)                      |     – |     0 | medium   |
| D49 | Start’s color slider attempts an update while Start is locked                                     | apps/guide-stoat/src/steps/22-editing/edits.ts:71 (setBoxColor)                  |     – |     0 | medium   |
| D50 | Canceling a color drag discards the redo branch                                                   | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:234 (StoatEditor)                |     – |     0 | medium   |
| D51 | An earlier Open can overwrite a later Open                                                        | apps/guide-stoat/src/steps/22-editing/file.ts:29 (openFromFile)                  |     – |     0 | medium   |
| D52 | Connection snapping offers centers that cannot accept the drop                                    | apps/guide-stoat/src/steps/22-editing/centers.ts:17 (BOX_CENTERS.collect)        |     – |     0 | medium   |
| D53 | Resizing through the Overview bypasses Stoat's minimum box size                                   | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:293 (StoatEditor)                |     – |     0 | medium   |
| D54 | Hiding the rulers removes existing guides from drawing and snapping                               | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:157 (StoatEditor)                |     – |     0 | low      |
| D55 | The box tool commits at the root while editing inside a group                                     | apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx:30 (BoxInsert)               |     – |     0 | medium   |
| D56 | A non-box hit can veto a connection to a box beneath it                                           | apps/guide-stoat/src/steps/22-editing/connect.ts:50 (connectAction)              |     – |     0 | low      |
| D57 | Resizing a box leaves its label at the old center                                                 | apps/guide-stoat/src/steps/22-editing/drawBox.ts:77 (LABEL_PAINTER.paint)        |     – |     0 | medium   |
| D58 | Open accepts a later chapter's derived connectors as zero-size static links                       | apps/guide-stoat/src/steps/22-editing/file.ts:29 (openFromFile)                  |     – |     0 | medium   |
| D59 | Modifier-clicking a connection handle leaves its claimed press without a binding                  | apps/guide-stoat/src/steps/22-editing/connect.ts:108 (connectContribution)       |     – |     0 | low      |
| D60 | Start’s color slider reports blue when Start has a gradient                                       | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:223 (StoatEditor)               |     – |     0 | medium   |
| D61 | The overview permits resizing below the main canvas’s minimum                                     | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:284 (StoatEditor)               |     – |     0 | medium   |
| D62 | Sidebar width can clip the overview at its own allowed minimum                                    | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:83 (StoatEditor sidebar limits) |     – |     0 | low      |
| D63 | The color slider throws when Start is locked                                                      | apps/guide-stoat/src/steps/19-snapping/edits.ts:71 (setBoxColor)                 |     – |     0 | medium   |
| D64 | Add box remains enabled when the boxes layer is locked                                            | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:165 (StoatEditor)               |     – |     0 | medium   |
| D65 | Connection drags can snap to invisible boxes                                                      | apps/guide-stoat/src/steps/19-snapping/centers.ts:16 (BOX_CENTERS.collect)       |     1 |     2 | medium   |
| D66 | Opening a document leaves the previous document’s guides active                                   | apps/guide-stoat/src/steps/19-snapping/rulers.ts:12 (useRulers)                  |     – |     0 | medium   |
| D67 | A modified click on a connection handle has no matching action                                    | apps/guide-stoat/src/steps/19-snapping/connect.ts:112 (connectContribution)      |     – |     0 | low      |
| D68 | History can show a step from the previous document                                                | apps/guide-stoat/src/steps/19-snapping/HistoryPanel.tsx:16 (HistoryPanel)        |     – |     0 | low      |
| D69 | Resizing the sidebar can push panels beyond the editor                                            | apps/guide-stoat/src/steps/19-snapping/Stoat.css:78 (.stoat-main)                |     – |     0 | medium   |
| D70 | Open accepts scene documents whose node data Stoat cannot render                                  | apps/guide-stoat/src/steps/19-snapping/file.ts:29 (openFromFile)                 |     – |     0 | medium   |
| D71 | Recolor attempts to edit locked boxes                                                             | apps/guide-stoat/src/steps/19-snapping/edits.ts:48 (recolor)                     |     – |     0 | medium   |
| D72 | A non-box above a target masks it from Connect                                                    | apps/guide-stoat/src/steps/19-snapping/connect.ts:50 (boxAt)                     |     – |     0 | medium   |
| D73 | Add box can report that there is space when every slot is occupied                                | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:166 (StoatEditor)               |     – |     0 | low      |
| D74 | Resizing a box leaves its label at the old center                                                 | apps/guide-stoat/src/steps/19-snapping/drawBox.ts:74 (LABEL_PAINTER)             |     – |     0 | medium   |
| D75 | Clicking an unavailable box row clears the existing selection                                     | apps/guide-stoat/src/steps/19-snapping/SelectionList.tsx:40 (SelectionList)      |     – |     0 | low      |
| D76 | A slow Open can replace the document chosen by a later Open                                       | apps/guide-stoat/src/steps/19-snapping/file.ts:29 (openFromFile)                 |     – |     0 | medium   |
| D77 | The overview is clipped at supported sidebar widths                                               | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:178 (StoatEditor)                   |     1 |     5 | medium   |
| D78 | A horizontal or vertical box drag records an insert its preview cannot draw                       | apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx:31 (BoxInsert)               |     1 |     1 | medium   |
| D79 | Chapter 19 draws new boxes outside the entered group                                              | apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:29 (BoxInsert)              |     1 |     5 | medium   |
| D80 | A connect drag can attach to a replacement source box                                             | apps/guide-stoat/src/steps/19-snapping/connect.ts:62 (connectAction)             |     1 |     4 | medium   |
| D81 | A missed pointer release can move boxes to the pointer's return location                          | apps/guide-stoat/src/steps/15-keys/move.ts:45 (moveBoxesAction)                  |     1 |     1 | medium   |
| D82 | Chapter 19's box drawing attempts to insert a box into a locked layer                             | apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:28 (BoxInsert)              |     1 |     5 | medium   |
| D83 | A connection drag can finish from a source box that was locked or hidden during the drag          | apps/guide-stoat/src/steps/19-snapping/connect.ts:62 (connectAction)             |     2 |     1 | low      |
| D84 | Chapter 22 can replay a box insert into a different parent than the one it was drawn in           | apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx:39 (BoxInsert)               |     2 |     4 | medium   |
| D85 | The first wheel dispatch after switching canvases can be missing from the production dispatch log | apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx:79 (DispatchLog)           |     2 |     3 | medium   |
| D86 | The chapter 17 dispatch log collapses in a short frame                                            | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:254 (StoatEditor)                |     2 |     3 | medium   |
| D87 | The last-operation panel can cover the Arrange keymap hint                                        | apps/guide-stoat/src/steps/22-editing/Stoat.css:171 (.stoat-last-operation)      |     2 |     2 | low      |
| D88 | The snapping example loses dispatches recorded before a trace switch                              | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:289 (StoatEditor)               |     3 |     1 | low      |
| D89 | A guide can make a connector drop on a box create no link                                         | apps/guide-stoat/src/steps/19-snapping/connect.ts:88 (connectAction)             |     4 |     1 | medium   |
| D90 | Chapter 19's dispatch log collapses in a short frame                                              | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:258 (StoatEditor)               |     4 |     2 | medium   |
| D91 | Rounded boxes are pickable in their empty corners                                                 | apps/guide-stoat/src/steps/19-snapping/drawBox.ts:21 (BOX_PAINTER)               |     5 |     1 | low      |
| D92 | Center snapping can preview one connection endpoint and commit a different one                    | apps/guide-stoat/src/steps/19-snapping/connect.ts:88 (connectAction onEnd)       |     5 |     1 | medium   |
| D93 | Editing the last draw can apply unrelated changes to box colors                                   | apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx:50 (BoxInsert commit)        |     5 |     1 | low      |
