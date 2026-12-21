# apps.guide-stoat.src.steps.16-tools: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.16-tools` (19 files, 1268 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.11. `skulkr scour report apps.guide-stoat.src.steps.16-tools` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.18 |    $0.02 |     1.4 |
|   2 | codex  |        6 |   0 |        8 |   2 |   6 |        8.2 |    0.2 |     2.0% | $0.45 |    $0.08 |     6.5 |
|   3 | codex  |        8 |   3 |       11 |   5 |   1 |       14.3 |    3.3 |    18.9% | $0.47 |    $0.10 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       11 |       14.3 |    3.3 |    18.9% |       – |
| all sources | Chao2     |         3 |       11 |        3.0 |    3.3 |    18.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                              | where                                                                     | first | codex | severity |
|-----|---------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Adding a box after a deletion can overlap a surviving box           | apps/guide-stoat/src/steps/16-tools/edits.ts:30 (addBox)                  |     1 |     3 | medium   |
| D2  | Boxes created by other tools exhaust the Add box row                | apps/guide-stoat/src/steps/16-tools/edits.ts:24 (addedBoxesOf)            |     1 |     3 | medium   |
| D3  | Start's color slider announces blue when Start has a different fill | apps/guide-stoat/src/steps/16-tools/Stoat.tsx:220 (StoatEditor)           |     1 |     3 | low      |
| D4  | The custom move sends a rotated group's child away from the pointer | apps/guide-stoat/src/steps/16-tools/move.ts:26 (moveBoxesAction)          |     1 |     1 | medium   |
| D5  | Moving the panel resize handle leaves the seam stationary           | apps/guide-stoat/src/steps/16-tools/Stoat.tsx:289 (StoatEditor)           |     1 |     1 | low      |
| D6  | Deep nesting resets the Boxes list indentation                      | apps/guide-stoat/src/steps/16-tools/Stoat.css:85 (Boxes list depth rules) |     1 |     3 | low      |
| D7  | Open can replace the document and then report that it failed        | apps/guide-stoat/src/steps/16-tools/file.ts:24 (openFromFile)             |     1 |     3 | medium   |
| D8  | Resizing a box leaves its label centered in the old bounds          | apps/guide-stoat/src/steps/16-tools/BoxInsert.tsx:20 (BoxInsert)          |     1 |     2 | medium   |
| D9  | Move group and Turn group stay enabled when the group is locked     | apps/guide-stoat/src/steps/16-tools/commands.ts:35 (commandsOf)           |     3 |     1 | medium   |
| D10 | Start's color slider calls a throwing mutator when Start is locked  | apps/guide-stoat/src/steps/16-tools/Stoat.tsx:221 (StoatEditor)           |     3 |     1 | medium   |
| D11 | Undo only partly reverses a Paint order solo toggle                 | apps/guide-stoat/src/steps/16-tools/TreePanel.tsx:43 (TreePanel)          |     3 |     1 | medium   |
