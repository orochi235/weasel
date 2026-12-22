# apps.guide-stoat.src.steps.15-keys: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.15-keys` (17 files, 1185 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.10. `skulkr scour report apps.guide-stoat.src.steps.15-keys` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.25 |    $0.03 |     1.7 |
|   2 | codex  |        9 |   3 |       12 |   6 |   6 |       13.5 |    1.5 |    11.1% | $0.49 |    $0.06 |     1.8 |
|   3 | codex  |        9 |   2 |       14 |   5 |   5 |       15.7 |    1.7 |     9.3% | $0.43 |    $0.08 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       14 |       15.7 |    1.7 |     9.3% |       – |
| all sources | Chao2     |         3 |       14 |        3.0 |    1.7 |     9.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                    | where                                                                        | first | codex | severity |
|-----|---------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Nested selection rows lose indentation after three ancestors              | apps/guide-stoat/src/steps/15-keys/Stoat.css:85 (selection list depth rules) |     1 |     2 | low      |
| D2  | Add box reuses an occupied slot after deleting an earlier box             | apps/guide-stoat/src/steps/15-keys/edits.ts:30 (addBox)                      |     1 |     3 | medium   |
| D3  | Duplicating opening boxes consumes Add box capacity                       | apps/guide-stoat/src/steps/15-keys/edits.ts:25 (addedBoxesOf)                |     1 |     2 | medium   |
| D4  | Start's color slider still accepts input when Start is locked or deleted  | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:213 (StoatEditor)               |     1 |     3 | medium   |
| D5  | Group commands remain enabled for a locked group                          | apps/guide-stoat/src/steps/15-keys/commands.ts:35 (commandsOf)               |     1 |     2 | medium   |
| D6  | One Paint order solo action requires multiple undos                       | apps/guide-stoat/src/steps/15-keys/TreePanel.tsx:42 (TreePanel)              |     1 |     3 | medium   |
| D7  | Opening a document can replace the scene and then report that Open failed | apps/guide-stoat/src/steps/15-keys/file.ts:24 (openFromFile)                 |     1 |     3 | medium   |
| D8  | Open accepts incompatible node payloads into Stoat's scene                | apps/guide-stoat/src/steps/15-keys/file.ts:23 (openFromFile)                 |     1 |     2 | medium   |
| D9  | Dispatch records from the two canvases appear in the same unlabeled log   | apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:86 (DispatchLog)          |     1 |     1 | low      |
| D10 | The overview canvas lacks the move and resize bindings promised for it    | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:287 (StoatEditor)               |     2 |     1 | medium   |
| D11 | The default sidebar extends past the guide's configured frame             | apps/guide-stoat/src/steps/15-keys/Stoat.css:53 (.stoat-body)                |     2 |     1 | medium   |
| D12 | Start's color slider announces blue when Start's fill is a gradient       | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:215 (StoatEditor)               |     2 |     2 | low      |
| D13 | Own move sends children of a turned group in the wrong direction          | apps/guide-stoat/src/steps/15-keys/move.ts:26 (movedPose)                    |     3 |     1 | medium   |
| D14 | Resizing a box leaves its label centered in the old rectangle             | apps/guide-stoat/src/steps/15-keys/Stoat.tsx:99 (label)                      |     3 |     1 | medium   |
