# apps.guide-stoat.src.steps.17-presets: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.17-presets` (18 files, 1163 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.07. `skulkr scour report apps.guide-stoat.src.steps.17-presets` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.17 |    $0.02 |     1.1 |
|   2 | codex  |        9 |   3 |       12 |   6 |   6 |       13.5 |    1.5 |    11.1% | $0.48 |    $0.05 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       12 |       13.5 |    1.5 |    11.1% |       – |
| all sources | Chao2     |         2 |       12 |        2.0 |    1.5 |    11.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                        | where                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Deleting an earlier added box makes Add Box overlap a surviving box           | apps/guide-stoat/src/steps/17-presets/edits.ts:30 (addBox)                |     1 |     2 | medium   |
| D2  | Drawing unrelated boxes can disable Add Box on an empty row                   | apps/guide-stoat/src/steps/17-presets/edits.ts:24 (addedBoxesOf)          |     1 |     2 | medium   |
| D3  | Fourth-level descendants lose all indentation in the Boxes list               | apps/guide-stoat/src/steps/17-presets/Stoat.css:85 (.stoat-list)          |     1 |     2 | low      |
| D4  | Move Group and Turn Group remain enabled for a locked group                   | apps/guide-stoat/src/steps/17-presets/commands.ts:35 (commandsOf)         |     1 |     1 | medium   |
| D5  | The Start color slider attempts to edit a locked box                          | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:200 (StoatEditor)         |     1 |     1 | medium   |
| D6  | The Start color slider reports blue when Start has a gradient                 | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:199 (StoatEditor)         |     1 |     2 | medium   |
| D7  | Add Box stays enabled when its destination layer is locked                    | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:142 (StoatEditor)         |     1 |     1 | medium   |
| D8  | The overview allows resizes forbidden on the main canvas                      | apps/guide-stoat/src/steps/17-presets/Stoat.tsx:262 (StoatEditor)         |     1 |     2 | medium   |
| D9  | Failed history restoration reports that Open failed after replacing the scene | apps/guide-stoat/src/steps/17-presets/file.ts:24 (openFromFile)           |     1 |     2 | medium   |
| D10 | Resizing a box leaves its label at the old center                             | apps/guide-stoat/src/steps/17-presets/drawBox.ts:68 (LABEL_PAINTER.paint) |     2 |     1 | medium   |
| D11 | A single Show Only or Lock Only click creates several undo steps              | apps/guide-stoat/src/steps/17-presets/TreePanel.tsx:42 (TreePanel)        |     2 |     1 | medium   |
| D12 | The dispatch log discards the first dispatch when switching canvas scopes     | apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx:80 (DispatchLog)    |     2 |     1 | low      |
