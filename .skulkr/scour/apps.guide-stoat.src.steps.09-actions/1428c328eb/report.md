# apps.guide-stoat.src.steps.09-actions: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.09-actions` (12 files, 719 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.50, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.50. `skulkr scour report apps.guide-stoat.src.steps.09-actions` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |  11 |       11 |  11 |   0 |          – |      – |        – | $0.22 |    $0.02 |     1.9 |
|   2 | codex  |        8 |   2 |       13 |   7 |   6 |       15.0 |    2.0 |    13.6% | $0.42 |    $0.05 |     1.2 |
|   3 | codex  |       12 |   2 |       15 |   5 |   4 |       17.1 |    2.1 |     9.0% | $0.55 |    $0.08 |     1.9 |
|   4 | codex  |        4 |   4 |       19 |   9 |   4 |       26.6 |    7.6 |    19.8% | $0.33 |    $0.08 |     1.3 |
|   5 | codex  |        5 |   2 |       21 |   7 |   8 |       23.4 |    2.5 |    10.9% | $0.42 |    $0.09 |     1.6 |
|   6 | codex  |        5 |   0 |       21 |   6 |   5 |       24.0 |    3.0 |     9.8% | $0.37 |    $0.11 |     1.6 |
|   7 | codex  |        4 |   1 |       22 |   7 |   4 |       27.3 |    5.3 |    11.8% | $0.38 |    $0.12 |     1.6 |
|   8 | codex  |        5 |   0 |       22 |   7 |   4 |       27.4 |    5.4 |    10.9% | $0.34 |    $0.14 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        7 |        7.8 |    0.8 |     5.6% |       – |
| all sources | Chao2     |         8 |       22 |        8.0 |    5.4 |    10.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                       | where                                                                        | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Box list loses indentation at the fourth nesting level                                       | apps/guide-stoat/src/steps/09-actions/Stoat.css:85 (box list indentation)    |     1 |     2 | low      |
| D2  | Deleting an early added box makes the next box overlap a surviving box                       | apps/guide-stoat/src/steps/09-actions/edits.ts:30 (addBox)                   |     1 |     3 | medium   |
| D3  | Duplicating opening boxes can fill the Add box quota without using the row                   | apps/guide-stoat/src/steps/09-actions/edits.ts:24 (addedBoxesOf)             |     1 |     3 | medium   |
| D4  | The color slider reports blue after Recolor gives Start a gradient                           | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:162 (StoatEditor)            |     1 |     3 | medium   |
| D5  | The color slider accepts input after Start has been deleted                                  | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:159 (StoatEditor)            |     1 |     2 | low      |
| D6  | Canceling a color drag can merge it with the next completed drag                             | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:164 (StoatEditor)            |     1 |     1 | medium   |
| D7  | Canceling a color drag replaces an out-of-palette starting fill                              | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:163 (StoatEditor)            |     1 |     1 | medium   |
| D8  | Move group and Turn group stay enabled when the scene refuses the edit                       | apps/guide-stoat/src/steps/09-actions/commands.ts:32 (commandsOf)            |     1 |     3 | medium   |
| D9  | Rounded boxes can be picked through their unpainted corners                                  | apps/guide-stoat/src/steps/09-actions/drawBox.ts:45 (BOX_PAINTER)            |     1 |     1 | low      |
| D10 | One Alt-click in Paint order can take several undos to reverse                               | apps/guide-stoat/src/steps/09-actions/TreePanel.tsx:44 (TreePanel)           |     1 |     3 | medium   |
| D11 | Locking Start leaves its color slider able to send a rejected edit                           | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:163 (StoatEditor)            |     1 |     3 | medium   |
| D12 | Add box remains enabled on a locked destination layer                                        | apps/guide-stoat/src/steps/09-actions/Stoat.tsx:115 (StoatEditor)            |     2 |     2 | medium   |
| D13 | Recolor offers an edit that a locked box makes fail                                          | apps/guide-stoat/src/steps/09-actions/commands.ts:56 (commandsOf)            |     2 |     2 | medium   |
| D14 | Clicking an unavailable box row clears an unrelated selection                                | apps/guide-stoat/src/steps/09-actions/SelectionList.tsx:36 (SelectionList)   |     3 |     1 | low      |
| D15 | Shift-arrow cannot extend the Boxes selection                                                | apps/guide-stoat/src/steps/09-actions/SelectionList.tsx:29 (SelectionList)   |     3 |     1 | low      |
| D16 | Canceling a color drag destroys the existing redo history                                    | apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:40 (BoxColorSlider) |     4 |     5 | medium   |
| D17 | Canceling a color drag can evict an older undo entry                                         | apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:40 (BoxColorSlider) |     4 |     4 | medium   |
| D18 | Widening the sidebar pushes its controls outside the chapter frame                           | apps/guide-stoat/src/steps/09-actions/Stoat.css:59 (.stoat-side)             |     4 |     4 | medium   |
| D19 | Locking Start during a color drag leaves the canceled color applied                          | apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:47 (BoxColorSlider) |     4 |     5 | medium   |
| D20 | The first palette color cannot be chosen directly from an off-palette fill with the keyboard | apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:14 (boxColorOf)     |     5 |     4 | low      |
| D21 | Toolbar zoom can move the view in the opposite direction                                     | apps/guide-stoat/src/steps/09-actions/commands.ts:27 (commandsOf)            |     5 |     1 | medium   |
| D22 | Panels collapse when wrapped toolbars consume the available height                           | apps/guide-stoat/src/steps/09-actions/Stoat.css:51 (.stoat-body)             |     7 |     1 | medium   |
