# apps.guide-stoat.src.steps.12-gestures: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.12-gestures` (15 files, 1067 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.16. `skulkr scour report apps.guide-stoat.src.steps.12-gestures` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.23 |    $0.02 |     1.4 |
|   2 | codex  |        8 |   3 |       13 |   8 |   5 |       16.2 |    3.2 |    19.8% | $0.41 |    $0.05 |     1.2 |
|   3 | codex  |       14 |   3 |       16 |   5 |   6 |       17.4 |    1.4 |     7.1% | $0.54 |    $0.07 |     2.2 |
|   4 | codex  |        5 |   4 |       20 |   8 |   7 |       23.4 |    3.4 |    13.7% | $0.33 |    $0.07 |     1.2 |
|   5 | codex  |        8 |   6 |       26 |  13 |   7 |       35.7 |    9.7 |    22.8% | $0.52 |    $0.08 |     2.4 |
|   6 | codex  |        5 |   1 |       27 |  11 |  10 |       32.0 |    5.0 |    16.1% | $0.31 |    $0.09 |     1.0 |
|   7 | codex  |        5 |   1 |       28 |  11 |   9 |       33.8 |    5.8 |    15.7% | $0.40 |    $0.10 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       13 |       19.1 |    6.1 |    23.7% |       – |
| all sources | Chao2     |         7 |       28 |        7.0 |    5.8 |    15.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                        | where                                                                       | first | codex | severity |
|-----|-------------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Adding a box after deleting an earlier one overlaps a surviving box           | apps/guide-stoat/src/steps/12-gestures/edits.ts:30 (addBox)                 |     1 |     3 | medium   |
| D2  | The Start color slider offers an edit after Start is deleted                  | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:183 (StoatEditor)          |     1 |     2 | low      |
| D3  | The Start color slider reports blue for off-palette fills                     | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:186 (StoatEditor)          |     1 |     3 | medium   |
| D4  | Open can replace the scene and then report that it failed                     | apps/guide-stoat/src/steps/12-gestures/file.ts:24 (openFromFile)            |     1 |     3 | medium   |
| D5  | Move group and Turn group remain enabled for a locked group                   | apps/guide-stoat/src/steps/12-gestures/commands.ts:35 (commandsOf)          |     1 |     3 | medium   |
| D6  | Add box remains enabled when the destination layer is locked                  | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:131 (StoatEditor)          |     1 |     2 | medium   |
| D7  | The Start color slider attempts to edit a locked box                          | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:187 (StoatEditor)          |     1 |     2 | medium   |
| D8  | Recolor includes locked boxes in its write batch                              | apps/guide-stoat/src/steps/12-gestures/edits.ts:52 (recolor)                |     1 |     2 | medium   |
| D9  | The gesture log drops multitouch movement updates                             | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:44 (watchGestures)  |     1 |     1 | medium   |
| D10 | The layout forces the sidebar outside a narrow frame                          | apps/guide-stoat/src/steps/12-gestures/Stoat.css:53 (.stoat-body)           |     1 |     3 | medium   |
| D11 | Duplicating an opening box consumes an Add box slot                           | apps/guide-stoat/src/steps/12-gestures/edits.ts:24 (addedBoxesOf)           |     2 |     2 | medium   |
| D12 | Releasing a mouse press outside the canvas leaves the gesture log tracking it | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:50 (watchGestures)  |     2 |     2 | medium   |
| D13 | Opening another Weasel document can load data the Stoat panels cannot read    | apps/guide-stoat/src/steps/12-gestures/file.ts:23 (openFromFile)            |     2 |     5 | high     |
| D14 | A two-finger gesture is counted twice when the first finger lifts             | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:38 (watchGestures)  |     3 |     1 | low      |
| D15 | Replacing the canvas handle reuses keys still held by the gesture log         | apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx:49 (GestureLog)       |     3 |     1 | low      |
| D16 | Deeply nested box rows lose all indentation                                   | apps/guide-stoat/src/steps/12-gestures/Stoat.css:75 (.stoat-list)           |     3 |     1 | low      |
| D17 | Short editor frames can hide the gesture log                                  | apps/guide-stoat/src/steps/12-gestures/Stoat.css:91 (.stoat-main)           |     4 |     3 | medium   |
| D18 | The gesture log drops bindable modifier-key presses                           | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:83 (watchGestures)  |     4 |     1 | low      |
| D19 | The color slider changes its scale during the same drag                       | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:207 (StoatEditor)          |     4 |     1 | low      |
| D20 | The history readout retains an undo from the previous document                | apps/guide-stoat/src/steps/12-gestures/HistoryPanel.tsx:15 (HistoryPanel)   |     4 |     3 | low      |
| D21 | The canvas stops fitting the page once the sidebar clips its viewport         | apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:235 (StoatEditor)          |     5 |     1 | medium   |
| D22 | Activating a locked or hidden box row clears a valid selection                | apps/guide-stoat/src/steps/12-gestures/SelectionList.tsx:40 (SelectionList) |     5 |     1 | medium   |
| D23 | Wildcard drag queries miss secondary and middle drags                         | apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx:28 (readRoute)        |     5 |     1 | medium   |
| D24 | The gesture watcher keeps a pending press after the canvas window loses focus | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:65 (watchGestures)  |     5 |     2 | low      |
| D25 | Keyboard context menus are absent from the gesture log                        | apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:65 (watchGestures)  |     5 |     2 | low      |
| D26 | Earlier file reads can overwrite a more recent Open                           | apps/guide-stoat/src/steps/12-gestures/commands.ts:52 (commandsOf)          |     5 |     2 | medium   |
| D27 | The canvas caption can extend the stage's scrollable area                     | apps/guide-stoat/src/steps/12-gestures/Stoat.css:31 (.stoat-stage)          |     6 |     1 | low      |
| D28 | Paint stays enabled for a selection that contains only locked boxes           | apps/guide-stoat/src/steps/12-gestures/paint.ts:35 (paintAction)            |     7 |     1 | medium   |
