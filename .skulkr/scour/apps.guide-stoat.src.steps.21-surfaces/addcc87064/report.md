# apps.guide-stoat.src.steps.21-surfaces: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.21-surfaces` (26 files, 1679 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.55). The next defect should cost about $0.10. `skulkr scour report apps.guide-stoat.src.steps.21-surfaces` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.36 |    $0.04 |     2.0 |
|   2 | codex  |       10 |   3 |       13 |   6 |   7 |       14.3 |    1.3 |     9.0% | $0.52 |    $0.07 |     2.2 |
|   3 | codex  |        9 |   3 |       16 |   5 |   9 |       16.9 |    0.9 |     6.2% | $0.42 |    $0.08 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       16 |       16.9 |    0.9 |     6.2% |       – |
| all sources | Chao2     |         3 |       16 |        3.0 |    0.9 |     6.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                | where                                                                       | first | codex | severity |
|-----|-----------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Resizing through the Overview bypasses the main canvas’s minimum size | apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:292 (StoatEditor)          |     1 |     2 | medium   |
| D2  | Start’s slider offers a usable control after Start is deleted         | apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:231 (StoatEditor)          |     1 |     2 | low      |
| D3  | Recolor makes the slider announce a fill that Start does not have     | apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:234 (StoatEditor)          |     1 |     3 | low      |
| D4  | Add box stays enabled on a locked Boxes layer                         | apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:174 (StoatEditor)          |     1 |     2 | medium   |
| D5  | Start’s color slider attempts a write through the scene lock          | apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:235 (StoatEditor)          |     1 |     2 | medium   |
| D6  | Canceling a color drag can replace Start’s original gradient          | apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:235 (StoatEditor)          |     1 |     2 | medium   |
| D7  | Connection snapping targets hidden boxes                              | apps/guide-stoat/src/steps/21-surfaces/centers.ts:16 (BOX_CENTERS.collect)  |     1 |     2 | medium   |
| D8  | Recolor attempts to repaint locked boxes                              | apps/guide-stoat/src/steps/21-surfaces/edits.ts:49 (recolor)                |     1 |     2 | medium   |
| D9  | Rounded boxes can be picked in their unpainted corners                | apps/guide-stoat/src/steps/21-surfaces/drawBox.ts:55 (BOX_PAINTER)          |     1 |     1 | low      |
| D10 | A modified click on a connection handle is claimed and then dropped   | apps/guide-stoat/src/steps/21-surfaces/connect.ts:107 (connectContribution) |     1 |     3 | low      |
| D11 | Open accepts documents with incompatible node data                    | apps/guide-stoat/src/steps/21-surfaces/file.ts:29 (openFromFile)            |     2 |     2 | medium   |
| D12 | Snapping can move a valid connection drop off its target              | apps/guide-stoat/src/steps/21-surfaces/connect.ts:74 (connectAction)        |     2 |     1 | medium   |
| D13 | An allowed panel width clips the overview                             | apps/guide-stoat/src/steps/21-surfaces/prefs.ts:9 (SIDE)                    |     2 |     2 | medium   |
| D14 | The box tool inserts at the root when drawing inside an entered group | apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx:34 (BoxInsert)         |     3 |     1 | medium   |
| D15 | A resized box's label keeps the center of its old rectangle           | apps/guide-stoat/src/steps/21-surfaces/drawBox.ts:75 (LABEL_PAINTER)        |     3 |     1 | medium   |
| D16 | The workspace and panels overflow the app on narrower frames          | apps/guide-stoat/src/steps/21-surfaces/Stoat.css:51 (.stoat-body)           |     3 |     1 | medium   |
