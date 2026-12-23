# apps.guide-stoat.src.steps.14-drags: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.14-drags` (17 files, 1122 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.28. `skulkr scour report apps.guide-stoat.src.steps.14-drags` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.18 |    $0.03 |     1.3 |
|   2 | codex  |       11 |   7 |       14 |   9 |   5 |       18.1 |    4.0 |    22.4% | $0.54 |    $0.05 |     2.0 |
|   3 | codex  |       10 |   1 |       15 |   5 |   5 |       16.7 |    1.7 |     8.3% | $0.56 |    $0.09 |     2.3 |
|   4 | codex  |        3 |   3 |       18 |   8 |   5 |       22.8 |    4.8 |    17.1% | $0.44 |    $0.10 |     2.4 |
|   5 | codex  |        2 |   1 |       19 |   8 |   6 |       23.3 |    4.3 |    16.6% | $0.45 |    $0.11 |     2.3 |
|   6 | codex  |        3 |   1 |       20 |   8 |   6 |       24.4 |    4.4 |    16.2% | $0.39 |    $0.13 |     1.6 |
|   7 | codex  |        4 |   3 |       23 |  11 |   6 |       31.6 |    8.6 |    22.2% | $0.43 |    $0.13 |     2.1 |
|   8 | codex  |        4 |   0 |       23 |   9 |   7 |       28.1 |    5.1 |    16.0% | $0.45 |    $0.15 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        8 |       11.2 |    3.2 |    20.0% |       – |
| all sources | Chao2     |         8 |       23 |        8.0 |    5.1 |    16.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                           | where                                                                  | first | codex | severity |
|-----|----------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Deleting an early added box makes the next box overlap a surviving box           | apps/guide-stoat/src/steps/14-drags/edits.ts:30 (addBox)               |     1 |     3 | medium   |
| D2  | The color slider reports blue when Start has a gradient or custom color          | apps/guide-stoat/src/steps/14-drags/Stoat.tsx:210 (StoatEditor)        |     1 |     3 | low      |
| D3  | The Boxes list loses indentation at the fourth nesting level                     | apps/guide-stoat/src/steps/14-drags/Stoat.css:85 (depth selectors)     |     1 |     3 | low      |
| D4  | Move group and Turn group remain enabled after the group is locked               | apps/guide-stoat/src/steps/14-drags/commands.ts:35 (commandsOf)        |     1 |     3 | medium   |
| D5  | Start's color slider attempts to edit a locked box                               | apps/guide-stoat/src/steps/14-drags/Stoat.tsx:211 (StoatEditor)        |     1 |     3 | medium   |
| D6  | Canceling a color drag leaves the preview color and its history entry applied    | apps/guide-stoat/src/steps/14-drags/Stoat.tsx:211 (StoatEditor)        |     1 |     2 | medium   |
| D7  | Failed history restore can replace the open document despite the failure message | apps/guide-stoat/src/steps/14-drags/file.ts:24 (openFromFile)          |     1 |     1 | medium   |
| D8  | Duplicating opening boxes can fill an empty Add box row                          | apps/guide-stoat/src/steps/14-drags/edits.ts:24 (addedBoxesOf)         |     2 |     1 | medium   |
| D9  | Start's color slider accepts edits after the Start box has been deleted          | apps/guide-stoat/src/steps/14-drags/Stoat.tsx:210 (StoatEditor)        |     2 |     2 | medium   |
| D10 | Boxes' own move moves a selected member twice when its group is also selected    | apps/guide-stoat/src/steps/14-drags/move.ts:19 (moveBoxesAction start) |     2 |     1 | medium   |
| D11 | A lock applied during Boxes' own move makes release attempt a forbidden write    | apps/guide-stoat/src/steps/14-drags/move.ts:40 (moveBoxesAction onEnd) |     2 |     1 | low      |
| D12 | Alt-clicking an eye or lock splits one Paint order operation across undo entries | apps/guide-stoat/src/steps/14-drags/TreePanel.tsx:42 (TreePanel write) |     2 |     2 | medium   |
| D13 | Add box is offered while its destination layer is locked                         | apps/guide-stoat/src/steps/14-drags/Stoat.tsx:154 (StoatEditor)        |     2 |     2 | medium   |
| D14 | Recolor submits writes to locked boxes                                           | apps/guide-stoat/src/steps/14-drags/edits.ts:48 (recolor)              |     2 |     2 | medium   |
| D15 | Opening a document leaves the previous document's last history step on screen    | apps/guide-stoat/src/steps/14-drags/HistoryPanel.tsx:15 (HistoryPanel) |     3 |     1 | low      |
| D16 | Stoat's custom move sends a rotated group's child away from the pointer          | apps/guide-stoat/src/steps/14-drags/move.ts:34 (movedPose)             |     4 |     1 | medium   |
| D17 | The panel resize range puts the panels outside the chapter's viewport            | apps/guide-stoat/src/steps/14-drags/Stoat.css:57 (sidebar sizing)      |     4 |     3 | medium   |
| D18 | Open installs box data that the editor cannot read                               | apps/guide-stoat/src/steps/14-drags/file.ts:29 (openFromFile)          |     4 |     5 | medium   |
| D19 | Recolor stays enabled when there are too few boxes to rotate their fills         | apps/guide-stoat/src/steps/14-drags/edits.ts:51 (canRecolor)           |     5 |     1 | low      |
| D20 | A box hidden during a custom drag still moves on release                         | apps/guide-stoat/src/steps/14-drags/move.ts:29 (moveBoxesAction.start) |     6 |     1 | medium   |
| D21 | The dispatch log can collapse to zero height                                     | apps/guide-stoat/src/steps/14-drags/Stoat.css:95 (.stoat-dispatches)   |     7 |     2 | medium   |
| D22 | An older Open that finishes late can overwrite a newer document                  | apps/guide-stoat/src/steps/14-drags/file.ts:29 (openFromFile)          |     7 |     2 | medium   |
| D23 | An in-progress custom move can overwrite a newer pose edit                       | apps/guide-stoat/src/steps/14-drags/move.ts:33 (movedPose)             |     7 |     1 | medium   |
