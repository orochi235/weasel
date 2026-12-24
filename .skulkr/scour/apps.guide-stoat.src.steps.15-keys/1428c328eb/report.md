# apps.guide-stoat.src.steps.15-keys: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.15-keys` (17 files, 1185 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.24. `skulkr scour report apps.guide-stoat.src.steps.15-keys` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.25 |    $0.03 |     1.7 |
|   2 | codex  |        9 |   3 |       12 |   6 |   6 |       13.5 |    1.5 |    11.1% | $0.49 |    $0.06 |     1.8 |
|   3 | codex  |        9 |   2 |       14 |   5 |   5 |       15.7 |    1.7 |     9.3% | $0.43 |    $0.08 |     1.6 |
|   4 | codex  |        7 |   5 |       19 |   9 |   5 |       25.1 |    6.1 |    19.3% | $0.35 |    $0.08 |     1.5 |
|   5 | codex  |        8 |   3 |       22 |   8 |   8 |       25.2 |    3.2 |    12.7% | $0.49 |    $0.09 |     2.4 |
|   6 | codex  |        7 |   3 |       25 |  10 |   7 |       31.0 |    6.0 |    15.9% | $0.35 |    $0.09 |     1.4 |
|   7 | codex  |        5 |   1 |       26 |  11 |   5 |       36.4 |   10.4 |    17.7% | $0.43 |    $0.11 |     1.8 |
|   8 | codex  |        9 |   1 |       27 |   8 |   9 |       30.1 |    3.1 |     9.6% | $0.49 |    $0.12 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       16.1 |    1.1 |     6.3% |       – |
| all sources | Chao2     |         8 |       27 |        8.0 |    3.1 |     9.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                             | where                                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Nested selection rows lose indentation after three ancestors                       | apps/guide-stoat/src/steps/15-keys/Stoat.css:85 (selection list depth rules) |     1 |     2 | low      |
| D2  | Add box reuses an occupied slot after deleting an earlier box                      | apps/guide-stoat/src/steps/15-keys/edits.ts:30 (addBox)                      |     1 |     3 | medium   |
| D3  | Duplicating opening boxes consumes Add box capacity                                | apps/guide-stoat/src/steps/15-keys/edits.ts:25 (addedBoxesOf)                |     1 |     2 | medium   |
| D4  | Start's color slider still accepts input when Start is locked or deleted           | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:213 (StoatEditor)               |     1 |     3 | medium   |
| D5  | Group commands remain enabled for a locked group                                   | apps/guide-stoat/src/steps/15-keys/commands.ts:35 (commandsOf)               |     1 |     2 | medium   |
| D6  | One Paint order solo action requires multiple undos                                | apps/guide-stoat/src/steps/15-keys/TreePanel.tsx:42 (TreePanel)              |     1 |     3 | medium   |
| D7  | Opening a document can replace the scene and then report that Open failed          | apps/guide-stoat/src/steps/15-keys/file.ts:24 (openFromFile)                 |     1 |     3 | medium   |
| D8  | Open accepts incompatible node payloads into Stoat's scene                         | apps/guide-stoat/src/steps/15-keys/file.ts:23 (openFromFile)                 |     1 |     4 | medium   |
| D9  | Dispatch records from the two canvases appear in the same unlabeled log            | apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:86 (DispatchLog)          |     1 |     1 | low      |
| D10 | The overview canvas lacks the move and resize bindings promised for it             | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:287 (StoatEditor)               |     2 |     1 | medium   |
| D11 | The default sidebar extends past the guide's configured frame                      | apps/guide-stoat/src/steps/15-keys/Stoat.css:53 (.stoat-body)                |     2 |     1 | medium   |
| D12 | Start's color slider announces blue when Start's fill is a gradient                | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:215 (StoatEditor)               |     2 |     2 | low      |
| D13 | Own move sends children of a turned group in the wrong direction                   | apps/guide-stoat/src/steps/15-keys/move.ts:26 (movedPose)                    |     3 |     1 | medium   |
| D14 | Resizing a box leaves its label centered in the old rectangle                      | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:99 (label)                      |     3 |     5 | medium   |
| D15 | The dispatch log omits inputs that matched no binding                              | apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:77 (DispatchLog)          |     4 |     3 | low      |
| D16 | Panning the page caption off the right edge creates scrollable space               | apps/guide-stoat/src/steps/15-keys/Stoat.css:29 (.stoat-stage)               |     4 |     2 | low      |
| D17 | Recolor throws and rolls back when any box is locked                               | apps/guide-stoat/src/steps/15-keys/edits.ts:49 (recolor)                     |     4 |     5 | medium   |
| D18 | Add box stays available on a locked boxes layer                                    | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:155 (addBoxAction)              |     4 |     4 | medium   |
| D19 | Opening another file leaves the old document's last history step on screen         | apps/guide-stoat/src/steps/15-keys/HistoryPanel.tsx:14 (HistoryPanel)        |     4 |     4 | low      |
| D20 | The dispatch log drops the first input on a newly active canvas in production      | apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:74 (DispatchLog)          |     5 |     2 | medium   |
| D21 | A short editor frame can leave the dispatch log with no visible height             | apps/guide-stoat/src/steps/15-keys/Stoat.css:23 (.stoat-stage)               |     5 |     2 | medium   |
| D22 | A box locked during a custom drag still receives a pose write on release           | apps/guide-stoat/src/steps/15-keys/move.ts:47 (moveBoxesAction)              |     5 |     2 | medium   |
| D23 | A narrow canvas makes part of the fitted page unreachable without scrolling        | apps/guide-stoat/src/steps/15-keys/Stoat.css:28 (.stoat-stage)               |     6 |     1 | medium   |
| D24 | Custom Move can commit against a parent transform that changed during the drag     | apps/guide-stoat/src/steps/15-keys/move.ts:24 (moveBoxesAction)              |     6 |     1 | medium   |
| D25 | Custom Move attempts to write selections that are already locked                   | apps/guide-stoat/src/steps/15-keys/move.ts:21 (moveBoxesAction)              |     6 |     1 | medium   |
| D26 | Boxes' own move applies the drag twice to selected descendants of a selected group | apps/guide-stoat/src/steps/15-keys/move.ts:47 (moveBoxesAction)              |     7 |     2 | medium   |
| D27 | Color cancellation can undo a separate layer edit                                  | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:190 (previewColor)              |     8 |     1 | medium   |
