# apps.guide-stoat.src.steps.18-picking: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.18-picking` (20 files, 1362 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. `skulkr scour report apps.guide-stoat.src.steps.18-picking` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       13 |  13 |       13 |  13 |   0 |          – |      – |        – | $0.28 |    $0.02 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |       13 |          – |      – |        – |       – |
| all sources | Chao2     |         1 |       13 |        1.0 |      – |        – |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                      | where                                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Deleting an earlier added box makes the next Add box overlap a survivor     | apps/guide-stoat/src/steps/18-picking/edits.ts:30 (addBox)                |     1 |     1 | medium   |
| D2  | Drawn and duplicated boxes consume slots in the Add box row                 | apps/guide-stoat/src/steps/18-picking/edits.ts:25 (addedBoxesOf)          |     1 |     1 | medium   |
| D3  | Deeply nested boxes lose their list indentation                             | apps/guide-stoat/src/steps/18-picking/Stoat.css:85                        |     1 |     1 | low      |
| D4  | The picking example selects boxes through their transparent rounded corners | apps/guide-stoat/src/steps/18-picking/drawBox.ts:56 (BOX_PAINTER)         |     1 |     1 | medium   |
| D5  | Move group and Turn group stay enabled when the group is locked             | apps/guide-stoat/src/steps/18-picking/commands.ts:35 (commandsOf)         |     1 |     1 | medium   |
| D6  | Locking one box breaks the whole Recolor command                            | apps/guide-stoat/src/steps/18-picking/edits.ts:48 (recolor)               |     1 |     1 | medium   |
| D7  | Add box offers an edit into a locked layer                                  | apps/guide-stoat/src/steps/18-picking/Stoat.tsx:140 (StoatEditor)         |     1 |     1 | medium   |
| D8  | Start's color slider remains editable after Start is locked or deleted      | apps/guide-stoat/src/steps/18-picking/Stoat.tsx:198 (StoatEditor)         |     1 |     1 | medium   |
| D9  | The color slider reports blue for Start while Start has a gradient          | apps/guide-stoat/src/steps/18-picking/Stoat.tsx:197 (StoatEditor)         |     1 |     1 | low      |
| D10 | Open can replace the document before reporting that opening failed          | apps/guide-stoat/src/steps/18-picking/file.ts:24 (openFromFile)           |     1 |     1 | medium   |
| D11 | Releasing over the connection's source can connect to a box underneath      | apps/guide-stoat/src/steps/18-picking/connect.ts:52 (connectAction)       |     1 |     1 | low      |
| D12 | A modified press is claimed by the handle without a matching binding        | apps/guide-stoat/src/steps/18-picking/connect.ts:92 (connectContribution) |     1 |     1 | low      |
| D13 | One Alt-click in Paint order creates several separate undo steps            | apps/guide-stoat/src/steps/18-picking/TreePanel.tsx:42 (TreePanel)        |     1 |     1 | medium   |
