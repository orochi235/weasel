# apps.guide-stoat.src.steps.part2_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part2_1` (18 files, 1777 lines) at the frozen commit
`963a8f1e80`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.40, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.40. `skulkr scour report apps.guide-stoat.src.steps.part2_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   1 |        2 |   2 |   0 |          – |      – |        – | $0.82 |    $0.41 |     3.9 |
|   2 | codex  |        6 |   4 |        7 |   6 |   1 |       10.8 |    3.8 |    56.3% | $0.67 |    $0.21 |     3.3 |
|   3 | codex  |        3 |   0 |        7 |   4 |   2 |        9.7 |    2.7 |    24.2% | $0.57 |    $0.29 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         8 |       23 |       54.5 |   31.5 |    22.0% |       – |
| all sources | Chao2     |         8 |       23 |        3.0 |   31.5 |    22.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                           | where                                                                         | first | codex | severity |
|-----|----------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The right session loses its canvas in a narrow embed                             | apps/guide-stoat/src/steps/38-sessions/Sessions.css:32 (.sessions-pane--left) |     – |     0 | medium   |
| D2  | The room paints boxes through its floor                                          | apps/guide-stoat/src/steps/45-3d/renderer.ts:94 (createRoomLayer)             |     – |     0 | medium   |
| D3  | The player switch leaves history editing enabled                                 | apps/guide-stoat/src/steps/48-feature/Feature.tsx:74 (FeatureApp)             |     – |     0 | medium   |
| D4  | The registry reports inactive tool bindings as live                              | apps/guide-stoat/src/steps/49-registry/reflect.ts:114 (useRegistryRows)       |     – |     0 | low      |
| D5  | Replay loses the history that recorded Undo needs                                | apps/guide-stoat/src/steps/50-replay/baseline.ts:36 (restoreBaseline)         |     – |     0 | medium   |
| D6  | Replay uses the selection left over from the end of recording                    | apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)              |     – |     0 | medium   |
| D7  | Replay interprets a recorded drag with the currently active tool                 | apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)              |     – |     0 | medium   |
| D8  | Aborting replay leaves its wait-for-paint subscription attached                  | apps/guide-stoat/src/steps/50-replay/baseline.ts:20 (nextPaint)               |     – |     0 | low      |
| D9  | A new recording initially displays the previous recording's event count          | apps/guide-stoat/src/steps/50-replay/recording.ts:67 (createRecorder)         |     – |     0 | low      |
| D10 | The viewer omits the zoom modifier used on Windows and Linux                     | apps/guide-stoat/src/steps/51-viewer/Viewer.tsx:44 (ViewerApp)                |     – |     0 | low      |
| D11 | The registry inspector can leave the canvas no width                             | apps/guide-stoat/src/steps/49-registry/Registry.tsx:25 (RegistryApp)          |     – |     0 | medium   |
| D12 | Stopping an overshooting spring can put the zoom outside the slider's range      | apps/guide-stoat/src/steps/41-motion/readout.ts:44 (useReadout)               |     – |     0 | low      |
| D13 | History changes made through the panel disappear from a recording                | apps/guide-stoat/src/steps/50-replay/Replay.tsx:102 (ReplayApp)               |     – |     0 | medium   |
| D14 | The Boxes list reports multiple selections as a single-select listbox            | apps/guide-stoat/src/steps/42-scene-motion/BoxList.tsx:29 (BoxList)           |     – |     0 | low      |
| D15 | The walker opens outside a narrow canvas                                         | apps/guide-stoat/src/steps/43-rig/Walk.tsx:43 (WalkApp)                       |     – |     0 | medium   |
| D16 | Replacing ReplayApp's scene leaves the recorder on the old document              | apps/guide-stoat/src/steps/50-replay/Replay.tsx:64 (ReplayApp)                |     – |     0 | low      |
| D17 | Open can replace the scene and then report that it failed                        | apps/guide-stoat/src/steps/12-gestures/file.ts:24 (openFromFile)              |     – |     0 | medium   |
| D18 | The gesture log drops multitouch movement updates                                | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:44 (watchGestures)    |     – |     0 | medium   |
| D19 | Releasing a mouse press outside the canvas leaves the gesture log tracking it    | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:50 (watchGestures)    |     – |     0 | medium   |
| D20 | Opening another Weasel document can load data the Stoat panels cannot read       | apps/guide-stoat/src/steps/12-gestures/file.ts:23 (openFromFile)              |     – |     0 | high     |
| D21 | A two-finger gesture is counted twice when the first finger lifts                | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:38 (watchGestures)    |     – |     0 | low      |
| D22 | The gesture log drops bindable modifier-key presses                              | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:83 (watchGestures)    |     – |     0 | low      |
| D23 | The gesture watcher keeps a pending press after the canvas window loses focus    | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:65 (watchGestures)    |     – |     0 | low      |
| D24 | Keyboard context menus are absent from the gesture log                           | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:65 (watchGestures)    |     – |     0 | low      |
| D25 | Deleting a middle box makes Add box reuse an occupied slot                       | apps/guide-stoat/src/steps/13-bindings/edits.ts:30 (addBox)                   |     – |     0 | medium   |
| D26 | The Start color slider reports blue for the gradient                             | apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:187 (StoatEditor)            |     – |     0 | medium   |
| D27 | Deeply grouped boxes lose their list indentation                                 | apps/guide-stoat/src/steps/13-bindings/Stoat.css:85                           |     – |     0 | low      |
| D28 | Duplicating opening boxes consumes the Add box row's capacity                    | apps/guide-stoat/src/steps/13-bindings/edits.ts:25 (addedBoxesOf)             |     – |     0 | medium   |
| D29 | Open reports failure after replacing the current scene                           | apps/guide-stoat/src/steps/13-bindings/file.ts:24 (openFromFile)              |     – |     0 | medium   |
| D30 | The Start color slider stays enabled after deleting Start                        | apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:184 (StoatEditor)            |     – |     0 | low      |
| D31 | Short windows collapse the dispatch log to zero height                           | apps/guide-stoat/src/steps/13-bindings/Stoat.css:99 (.stoat-dispatches)       |     – |     0 | medium   |
| D32 | Move group and Turn group remain enabled after locking the group                 | apps/guide-stoat/src/steps/13-bindings/commands.ts:35 (commandsOf)            |     – |     0 | medium   |
| D33 | Start's color control invokes a forbidden edit when Start is locked              | apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:188 (StoatEditor)            |     – |     0 | medium   |
| D34 | Recolor changes the fill of locked boxes                                         | apps/guide-stoat/src/steps/13-bindings/edits.ts:47 (recolor)                  |     – |     0 | medium   |
| D35 | Add box remains enabled when the boxes layer is locked                           | apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:132 (StoatEditor)            |     – |     0 | medium   |
| D36 | Open trusts the generic document schema as Stoat node data                       | apps/guide-stoat/src/steps/13-bindings/file.ts:23 (openFromFile)              |     1 |     3 | medium   |
| D37 | The history panel carries the previous document's last step across Open          | apps/guide-stoat/src/steps/13-bindings/HistoryPanel.tsx:15 (HistoryPanel)     |     – |     0 | low      |
| D38 | Canceling a color drag destroys the existing redo branch                         | apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:39 (StartColor)         |     – |     0 | medium   |
| D39 | A color outside the palette cannot be replaced directly with the first swatch    | apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:31 (StartColor)         |     – |     0 | low      |
| D40 | Canceling a color drag after another command can leave the preview applied       | apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:38 (StartColor)         |     – |     0 | medium   |
| D41 | The sidebar collapses when wrapped toolbars consume the available height         | apps/guide-stoat/src/steps/13-bindings/Stoat.css:54 (.stoat-body)             |     – |     0 | medium   |
| D42 | Paint offers to edit a locked box                                                | apps/guide-stoat/src/steps/13-bindings/paint.ts:22 (boxesIn)                  |     – |     0 | medium   |
| D43 | Selection catches the transparent corners of a rounded box                       | apps/guide-stoat/src/steps/13-bindings/drawBox.ts:45 (BOX_PAINTER)            |     – |     0 | low      |
| D44 | Opening a large file can overwrite a newer Open                                  | apps/guide-stoat/src/steps/13-bindings/file.ts:29 (openFromFile)              |     – |     0 | medium   |
| D45 | The sidebar resize range pushes panels outside the frame                         | apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:62 (StoatEditor)             |     – |     0 | low      |
| D46 | The page caption floats in the workspace after the page corner leaves the canvas | apps/guide-stoat/src/steps/13-bindings/PageCaption.tsx:10 (PageCaption)       |     – |     0 | low      |
| D47 | Activating a locked or hidden box in the list clears an unrelated selection      | apps/guide-stoat/src/steps/13-bindings/SelectionList.tsx:40 (SelectionList)   |     – |     0 | low      |
| D48 | Deleting an early added box makes the next box overlap a surviving box           | apps/guide-stoat/src/steps/14-drags/edits.ts:30 (addBox)                      |     – |     0 | medium   |
| D49 | The color slider reports blue when Start has a gradient or custom color          | apps/guide-stoat/src/steps/14-drags/Stoat.tsx:210 (StoatEditor)               |     – |     0 | low      |
| D50 | The Boxes list loses indentation at the fourth nesting level                     | apps/guide-stoat/src/steps/14-drags/Stoat.css:85 (depth selectors)            |     – |     0 | low      |
| D51 | Move group and Turn group remain enabled after the group is locked               | apps/guide-stoat/src/steps/14-drags/commands.ts:35 (commandsOf)               |     – |     0 | medium   |
| D52 | Start's color slider attempts to edit a locked box                               | apps/guide-stoat/src/steps/14-drags/Stoat.tsx:211 (StoatEditor)               |     – |     0 | medium   |
| D53 | Canceling a color drag leaves the preview color and its history entry applied    | apps/guide-stoat/src/steps/14-drags/Stoat.tsx:211 (StoatEditor)               |     – |     0 | medium   |
| D54 | Failed history restore can replace the open document despite the failure message | apps/guide-stoat/src/steps/14-drags/file.ts:24 (openFromFile)                 |     – |     0 | medium   |
| D55 | Duplicating opening boxes can fill an empty Add box row                          | apps/guide-stoat/src/steps/14-drags/edits.ts:24 (addedBoxesOf)                |     – |     0 | medium   |
| D56 | Start's color slider accepts edits after the Start box has been deleted          | apps/guide-stoat/src/steps/14-drags/Stoat.tsx:210 (StoatEditor)               |     – |     0 | medium   |
| D57 | Boxes' own move moves a selected member twice when its group is also selected    | apps/guide-stoat/src/steps/14-drags/move.ts:19 (moveBoxesAction start)        |     – |     0 | medium   |
| D58 | A lock applied during Boxes' own move makes release attempt a forbidden write    | apps/guide-stoat/src/steps/14-drags/move.ts:40 (moveBoxesAction onEnd)        |     – |     0 | low      |
| D59 | Alt-clicking an eye or lock splits one Paint order operation across undo entries | apps/guide-stoat/src/steps/14-drags/TreePanel.tsx:42 (TreePanel write)        |     – |     0 | medium   |
| D60 | Add box is offered while its destination layer is locked                         | apps/guide-stoat/src/steps/14-drags/Stoat.tsx:154 (StoatEditor)               |     – |     0 | medium   |
| D61 | Recolor submits writes to locked boxes                                           | apps/guide-stoat/src/steps/14-drags/edits.ts:48 (recolor)                     |     – |     0 | medium   |
| D62 | Opening a document leaves the previous document's last history step on screen    | apps/guide-stoat/src/steps/14-drags/HistoryPanel.tsx:15 (HistoryPanel)        |     – |     0 | low      |
| D63 | Stoat's custom move sends a rotated group's child away from the pointer          | apps/guide-stoat/src/steps/14-drags/move.ts:34 (movedPose)                    |     – |     0 | medium   |
| D64 | The panel resize range puts the panels outside the chapter's viewport            | apps/guide-stoat/src/steps/14-drags/Stoat.css:57 (sidebar sizing)             |     – |     0 | medium   |
| D65 | Open installs box data that the editor cannot read                               | apps/guide-stoat/src/steps/14-drags/file.ts:29 (openFromFile)                 |     2 |     1 | medium   |
| D66 | Recolor stays enabled when there are too few boxes to rotate their fills         | apps/guide-stoat/src/steps/14-drags/edits.ts:51 (canRecolor)                  |     – |     0 | low      |
| D67 | A box hidden during a custom drag still moves on release                         | apps/guide-stoat/src/steps/14-drags/move.ts:29 (moveBoxesAction.start)        |     – |     0 | medium   |
| D68 | The dispatch log can collapse to zero height                                     | apps/guide-stoat/src/steps/14-drags/Stoat.css:95 (.stoat-dispatches)          |     – |     0 | medium   |
| D69 | An older Open that finishes late can overwrite a newer document                  | apps/guide-stoat/src/steps/14-drags/file.ts:29 (openFromFile)                 |     – |     0 | medium   |
| D70 | An in-progress custom move can overwrite a newer pose edit                       | apps/guide-stoat/src/steps/14-drags/move.ts:33 (movedPose)                    |     – |     0 | medium   |
| D71 | Dispatch records from the two canvases appear in the same unlabeled log          | apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:86 (DispatchLog)           |     – |     0 | low      |
| D72 | The dispatch log omits inputs that matched no binding                            | apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:77 (DispatchLog)           |     1 |     1 | low      |
| D73 | The dispatch log drops the first input on a newly active canvas in production    | apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:74 (DispatchLog)           |     – |     0 | medium   |
| D74 | Locking one box disables Recolor for all the other, still unlocked boxes         | apps/guide-stoat/src/steps/14-drags/edits.ts:51 (canRecolor)                  |     1 |     1 | low      |
| D75 | Chapter 13's color slider announces the previous swatch during a preview         | apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:25 (StartColor)         |     2 |     2 | low      |
| D76 | Chapter 14's color slider announces the previous swatch during a preview         | apps/guide-stoat/src/steps/14-drags/StartColor.tsx:19 (StartColor)            |     2 |     1 | low      |
| D77 | Chapter 14's dispatch log grows wider than the canvas                            | apps/guide-stoat/src/steps/14-drags/Stoat.css:98 (.stoat-dispatches)          |     2 |     1 | low      |
| D78 | Chapter 15's dispatch log loses recent matches after unrelated key input         | apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:87 (DispatchLog)           |     2 |     2 | low      |
