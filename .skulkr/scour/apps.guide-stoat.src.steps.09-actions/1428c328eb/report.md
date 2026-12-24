# apps.guide-stoat.src.steps.09-actions: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.09-actions` (11 files, 719 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.09. `skulkr scour report apps.guide-stoat.src.steps.09-actions` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |  11 |       11 |  11 |   0 |          – |      – |        – | $0.22 |    $0.02 |     1.9 |
|   2 | codex  |        8 |   2 |       13 |   7 |   6 |       15.0 |    2.0 |    13.6% | $0.42 |    $0.05 |     1.2 |
|   3 | codex  |       12 |   2 |       15 |   5 |   4 |       17.1 |    2.1 |     9.0% | $0.55 |    $0.08 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       15 |       17.1 |    2.1 |     9.0% |       – |
| all sources | Chao2     |         3 |       15 |        3.0 |    2.1 |     9.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                     | where                                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Box list loses indentation at the fourth nesting level                     | apps/guide-stoat/src/steps/09-actions/Stoat.css:85 (box list indentation)  |     1 |     2 | low      |
| D2  | Deleting an early added box makes the next box overlap a surviving box     | apps/guide-stoat/src/steps/09-actions/edits.ts:30 (addBox)                 |     1 |     3 | medium   |
| D3  | Duplicating opening boxes can fill the Add box quota without using the row | apps/guide-stoat/src/steps/09-actions/edits.ts:24 (addedBoxesOf)           |     1 |     3 | medium   |
| D4  | The color slider reports blue after Recolor gives Start a gradient         | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:162 (StoatEditor)          |     1 |     3 | medium   |
| D5  | The color slider accepts input after Start has been deleted                | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:159 (StoatEditor)          |     1 |     2 | low      |
| D6  | Canceling a color drag can merge it with the next completed drag           | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:164 (StoatEditor)          |     1 |     1 | medium   |
| D7  | Canceling a color drag replaces an out-of-palette starting fill            | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:163 (StoatEditor)          |     1 |     1 | medium   |
| D8  | Move group and Turn group stay enabled when the scene refuses the edit     | apps/guide-stoat/src/steps/09-actions/commands.ts:32 (commandsOf)          |     1 |     3 | medium   |
| D9  | Rounded boxes can be picked through their unpainted corners                | apps/guide-stoat/src/steps/09-actions/drawBox.ts:45 (BOX_PAINTER)          |     1 |     1 | low      |
| D10 | One Alt-click in Paint order can take several undos to reverse             | apps/guide-stoat/src/steps/09-actions/TreePanel.tsx:44 (TreePanel)         |     1 |     3 | medium   |
| D11 | Locking Start leaves its color slider able to send a rejected edit         | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:163 (StoatEditor)          |     1 |     3 | medium   |
| D12 | Add box remains enabled on a locked destination layer                      | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:115 (StoatEditor)          |     2 |     2 | medium   |
| D13 | Recolor offers an edit that a locked box makes fail                        | apps/guide-stoat/src/steps/09-actions/commands.ts:56 (commandsOf)          |     2 |     2 | medium   |
| D14 | Clicking an unavailable box row clears an unrelated selection              | apps/guide-stoat/src/steps/09-actions/SelectionList.tsx:36 (SelectionList) |     3 |     1 | low      |
| D15 | Shift-arrow cannot extend the Boxes selection                              | apps/guide-stoat/src/steps/09-actions/SelectionList.tsx:29 (SelectionList) |     3 |     1 | low      |
