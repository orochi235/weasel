# apps.guide-stoat.src.steps.18-picking: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.18-picking` (20 files, 1362 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.30. `skulkr scour report apps.guide-stoat.src.steps.18-picking` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       13 |  13 |       13 |  13 |   0 |          – |      – |        – | $0.28 |    $0.02 |     2.0 |
|   2 | codex  |       11 |   6 |       19 |  15 |   4 |       33.1 |   14.1 |    42.5% | $0.44 |    $0.04 |     2.2 |
|   3 | codex  |       11 |   4 |       23 |  16 |   3 |       51.4 |   28.4 |    39.6% | $0.50 |    $0.05 |     2.3 |
|   4 | codex  |        8 |   0 |       23 |  14 |   4 |       41.4 |   18.4 |    28.7% | $0.40 |    $0.07 |     1.6 |
|   5 | codex  |        8 |   0 |       23 |  12 |   5 |       34.5 |   11.5 |    20.7% | $0.42 |    $0.09 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       14 |       14.7 |    0.7 |     4.1% |       – |
| all sources | Chao2     |         5 |       23 |        5.0 |   11.5 |    20.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                            | where                                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Deleting an earlier added box makes the next Add box overlap a survivor           | apps/guide-stoat/src/steps/18-picking/edits.ts:30 (addBox)                |     1 |     1 | medium   |
| D2  | Drawn and duplicated boxes consume slots in the Add box row                       | apps/guide-stoat/src/steps/18-picking/edits.ts:25 (addedBoxesOf)          |     1 |     1 | medium   |
| D3  | Deeply nested boxes lose their list indentation                                   | apps/guide-stoat/src/steps/18-picking/Stoat.css:85                        |     1 |     1 | low      |
| D4  | The picking example selects boxes through their transparent rounded corners       | apps/guide-stoat/src/steps/18-picking/drawBox.ts:56 (BOX_PAINTER)         |     1 |     1 | medium   |
| D5  | Move group and Turn group stay enabled when the group is locked                   | apps/guide-stoat/src/steps/18-picking/commands.ts:35 (commandsOf)         |     1 |     1 | medium   |
| D6  | Locking one box breaks the whole Recolor command                                  | apps/guide-stoat/src/steps/18-picking/edits.ts:48 (recolor)               |     1 |     5 | medium   |
| D7  | Add box offers an edit into a locked layer                                        | apps/guide-stoat/src/steps/18-picking/Stoat.tsx:140 (StoatEditor)         |     1 |     5 | medium   |
| D8  | Start's color slider remains editable after Start is locked or deleted            | apps/guide-stoat/src/steps/18-picking/Stoat.tsx:198 (StoatEditor)         |     1 |     5 | medium   |
| D9  | The color slider reports blue for Start while Start has a gradient                | apps/guide-stoat/src/steps/18-picking/Stoat.tsx:197 (StoatEditor)         |     1 |     5 | medium   |
| D10 | Open can replace the document before reporting that opening failed                | apps/guide-stoat/src/steps/18-picking/file.ts:24 (openFromFile)           |     1 |     1 | medium   |
| D11 | Releasing over the connection's source can connect to a box underneath            | apps/guide-stoat/src/steps/18-picking/connect.ts:52 (connectAction)       |     1 |     1 | low      |
| D12 | A modified press is claimed by the handle without a matching binding              | apps/guide-stoat/src/steps/18-picking/connect.ts:92 (connectContribution) |     1 |     1 | low      |
| D13 | One Alt-click in Paint order creates several separate undo steps                  | apps/guide-stoat/src/steps/18-picking/TreePanel.tsx:42 (TreePanel)        |     1 |     1 | medium   |
| D14 | The overview bypasses the editor's minimum box size                               | apps/guide-stoat/src/steps/18-picking/Stoat.tsx:253 (StoatEditor)         |     2 |     2 | medium   |
| D15 | Resizing a box leaves its label centered in the old rectangle                     | apps/guide-stoat/src/steps/18-picking/drawBox.ts:75 (LABEL_PAINTER.paint) |     2 |     3 | medium   |
| D16 | A structurally valid scene file can break Stoat after Open reports success        | apps/guide-stoat/src/steps/18-picking/file.ts:29 (openFromFile)           |     2 |     3 | medium   |
| D17 | A slow earlier Open can overwrite a later Open                                    | apps/guide-stoat/src/steps/18-picking/file.ts:29 (openFromFile)           |     2 |     2 | medium   |
| D18 | The sidebar can shrink below the width of its overview canvas                     | apps/guide-stoat/src/steps/18-picking/Stoat.tsx:69 (SIDE)                 |     2 |     2 | low      |
| D19 | Drawing a box while editing inside a group inserts it at the root                 | apps/guide-stoat/src/steps/18-picking/BoxInsert.tsx:22 (BoxInsert)        |     2 |     1 | medium   |
| D20 | Canceling a color drag can replace the original fill and merge into the next edit | apps/guide-stoat/src/steps/18-picking/Stoat.tsx:198 (StoatEditor)         |     3 |     2 | medium   |
| D21 | A narrow frame can push the panels past the right edge                            | apps/guide-stoat/src/steps/18-picking/Stoat.css:49 (.stoat-body)          |     3 |     1 | medium   |
| D22 | A connection can commit with a source from the previous document                  | apps/guide-stoat/src/steps/18-picking/connect.ts:65 (connectAction onEnd) |     3 |     1 | low      |
| D23 | The history panel can retain the previous document's last step                    | apps/guide-stoat/src/steps/18-picking/HistoryPanel.tsx:16 (HistoryPanel)  |     3 |     2 | low      |
