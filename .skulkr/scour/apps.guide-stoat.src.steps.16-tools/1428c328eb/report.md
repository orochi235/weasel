# apps.guide-stoat.src.steps.16-tools: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.16-tools` (20 files, 1268 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.27. `skulkr scour report apps.guide-stoat.src.steps.16-tools` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   8 |        7 |   7 |   0 |          – |      – |        – | $0.18 |    $0.03 |     1.4 |
|   2 | codex  |        6 |   0 |        7 |   1 |   6 |        7.0 |    0.0 |     0.6% | $0.45 |    $0.09 |     6.5 |
|   3 | codex  |        8 |   3 |       10 |   4 |   1 |       12.0 |    2.0 |    15.2% | $0.47 |    $0.11 |     1.5 |
|   4 | codex  |        7 |   6 |       16 |  10 |   0 |       49.8 |   33.8 |    33.3% | $0.42 |    $0.10 |     1.8 |
|   5 | codex  |        6 |   2 |       18 |   9 |   3 |       28.8 |   10.8 |    22.7% | $0.37 |    $0.11 |     1.5 |
|   6 | codex  |        8 |   1 |       19 |   7 |   3 |       25.8 |    6.8 |    14.6% | $0.36 |    $0.12 |     1.6 |
|   7 | codex  |        6 |   1 |       20 |   7 |   2 |       30.5 |   10.5 |    13.3% | $0.47 |    $0.14 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       11 |       12.7 |    1.7 |     7.7% |       – |
| all sources | Chao2     |         7 |       20 |        7.0 |   10.5 |    13.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                              | where                                                                      | first | codex | severity |
|-----|---------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Adding a box after a deletion can overlap a surviving box           | apps/guide-stoat/src/steps/16-tools/edits.ts:30 (addBox)                   |     1 |     3 | medium   |
| D2  | Boxes created by other tools exhaust the Add box row                | apps/guide-stoat/src/steps/16-tools/edits.ts:24 (addedBoxesOf)             |     1 |     3 | medium   |
| D3  | Start's color slider announces blue when Start has a different fill | apps/guide-stoat/src/steps/16-tools/Stoat.tsx:220 (StoatEditor)            |     1 |     3 | low      |
| D4  | The custom move sends a rotated group's child away from the pointer | apps/guide-stoat/src/steps/16-tools/move.ts:26 (moveBoxesAction)           |     1 |     2 | medium   |
| D5  | Moving the panel resize handle leaves the seam stationary           | apps/guide-stoat/src/steps/16-tools/Stoat.tsx:289 (StoatEditor)            |     1 |     1 | low      |
| D6  | Deep nesting resets the Boxes list indentation                      | apps/guide-stoat/src/steps/16-tools/Stoat.css:85 (Boxes list depth rules)  |     1 |     3 | low      |
| D7  | Open can replace the document and then report that it failed        | apps/guide-stoat/src/steps/16-tools/file.ts:24 (openFromFile)              |     1 |     3 | medium   |
| D8  | Resizing a box leaves its label centered in the old bounds          | apps/guide-stoat/src/steps/16-tools/BoxInsert.tsx:20 (BoxInsert)           |     1 |     5 | medium   |
| D9  | Move group and Turn group stay enabled when the group is locked     | apps/guide-stoat/src/steps/16-tools/commands.ts:35 (commandsOf)            |     3 |     1 | medium   |
| D10 | Start's color slider calls a throwing mutator when Start is locked  | apps/guide-stoat/src/steps/16-tools/Stoat.tsx:221 (StoatEditor)            |     3 |     1 | medium   |
| D11 | Undo only partly reverses a Paint order solo toggle                 | apps/guide-stoat/src/steps/16-tools/TreePanel.tsx:43 (TreePanel)           |     3 |     1 | medium   |
| D12 | Add box stays enabled when its destination layer is locked          | apps/guide-stoat/src/steps/16-tools/Stoat.tsx:160 (addBoxAction)           |     4 |     3 | medium   |
| D13 | A canceled color drag discards redo history that predated the drag  | apps/guide-stoat/src/steps/16-tools/BoxColorSlider.tsx:41 (BoxColorSlider) |     4 |     4 | medium   |
| D14 | A canceled color drag can evict the oldest undo entry               | apps/guide-stoat/src/steps/16-tools/BoxColorSlider.tsx:41 (BoxColorSlider) |     4 |     3 | medium   |
| D15 | Recolor fails when one of the boxes is locked                       | apps/guide-stoat/src/steps/16-tools/edits.ts:49 (recolor)                  |     4 |     4 | medium   |
| D16 | Opening a scene document trusts foreign node payloads               | apps/guide-stoat/src/steps/16-tools/file.ts:29 (openFromFile)              |     4 |     3 | medium   |
| D17 | An earlier Open can overwrite a later Open                          | apps/guide-stoat/src/steps/16-tools/file.ts:29 (openFromFile)              |     4 |     1 | low      |
| D18 | Sidebar can be resized until its controls extend past the editor    | apps/guide-stoat/src/steps/16-tools/Stoat.css:45 (.stoat-body)             |     5 |     2 | medium   |
| D19 | Zoom in can zoom out after wheel zoom                               | apps/guide-stoat/src/steps/16-tools/commands.ts:31 (commandsOf)            |     5 |     1 | medium   |
| D20 | The minimum panel width clips the overview                          | apps/guide-stoat/src/steps/16-tools/Stoat.tsx:289 (StoatEditor)            |     6 |     2 | low      |
| D21 | Imported node IDs can send tree toggles to a layer                  | apps/guide-stoat/src/steps/16-tools/TreePanel.tsx:46 (TreePanel)           |     7 |     1 | low      |
