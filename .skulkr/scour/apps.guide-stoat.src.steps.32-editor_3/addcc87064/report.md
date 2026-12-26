# apps.guide-stoat.src.steps.32-editor_3: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.32-editor_3` (8 files, 966 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.46, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.46. `skulkr scour report apps.guide-stoat.src.steps.32-editor_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.18 |    $0.04 |     1.0 |
|   2 | codex  |        8 |   4 |        9 |   4 |   5 |        9.8 |    0.8 |     8.2% | $0.37 |    $0.06 |     1.5 |
|   3 | codex  |        5 |   1 |       10 |   5 |   1 |       13.3 |    3.3 |    21.9% | $0.31 |    $0.09 |     1.1 |
|   4 | codex  |        7 |   1 |       11 |   5 |   1 |       14.8 |    3.8 |    17.0% | $0.40 |    $0.11 |     1.8 |
|   5 | codex  |        8 |   1 |       12 |   3 |   4 |       12.9 |    0.9 |     5.1% | $0.44 |    $0.14 |     2.0 |
|   6 | codex  |        3 |   2 |       14 |   5 |   4 |       16.6 |    2.6 |    10.0% | $0.52 |    $0.16 |     2.7 |
|   7 | codex  |        2 |   0 |       14 |   4 |   5 |       15.4 |    1.4 |     7.1% | $0.55 |    $0.20 |     2.8 |
|   8 | codex  |        2 |   1 |       15 |   5 |   4 |       17.7 |    2.7 |     9.7% | $0.63 |    $0.23 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        4 |        4.3 |    0.3 |    19.0% |       – |
| all sources | Chao2     |         8 |       15 |        8.0 |    2.7 |     9.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                           | where                                                                 | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | Add box counts boxes made by unrelated commands when choosing its next label                                     | apps/guide-stoat/src/steps/32-editor/edits.ts:43 (addBox)             |     1 |     4 | low      |
| D2  | An older Open can overwrite the most recently chosen document                                                    | apps/guide-stoat/src/steps/32-editor/file.ts:35 (openFromFile)        |     1 |     7 | medium   |
| D3  | Moving linked boxes into partial overlap reverses the arrow                                                      | apps/guide-stoat/src/steps/32-editor/link.ts:30 (endsOf)              |     1 |     5 | medium   |
| D4  | Start's color slider stays active after Start is deleted                                                         | apps/guide-stoat/src/steps/32-editor/toolbars.tsx:90 (HistoryBar)     |     1 |     5 | medium   |
| D5  | Canceling a color drag can replace Start's gradient with blue                                                    | apps/guide-stoat/src/steps/32-editor/toolbars.tsx:103 (HistoryBar)    |     1 |     5 | medium   |
| D6  | Add box is enabled when the lane is locked                                                                       | apps/guide-stoat/src/steps/32-editor/edits.ts:35 (canAddBox)          |     2 |     2 | medium   |
| D7  | A locked box prevents Recolor from repainting the unlocked boxes                                                 | apps/guide-stoat/src/steps/32-editor/edits.ts:60 (recolor)            |     2 |     1 | medium   |
| D8  | The history color slider stays active and sends edits when its box is locked                                     | apps/guide-stoat/src/steps/32-editor/toolbars.tsx:98 (HistoryBar)     |     2 |     2 | medium   |
| D9  | A canceled color drag leaves its history entry open, so the next drag joins it                                   | apps/guide-stoat/src/steps/32-editor/toolbars.tsx:103 (HistoryBar)    |     2 |     2 | low      |
| D10 | Opening a scene document accepts box data that crashes Stoat                                                     | apps/guide-stoat/src/steps/32-editor/file.ts:35 (openFromFile)        |     3 |     2 | medium   |
| D11 | Duplicate can grow a full lane past four boxes                                                                   | apps/guide-stoat/src/steps/32-editor/lane.ts:27 (LaneDrops)           |     4 |     1 | medium   |
| D12 | Start's color slider shows blue when Start has a custom color that is not in the palette                         | apps/guide-stoat/src/steps/32-editor/toolbars.tsx:90 (HistoryBar)     |     5 |     1 | low      |
| D13 | A connection handle can take the selection's resize handle                                                       | apps/guide-stoat/src/steps/32-editor/handle.ts:35 (connectAffordance) |     6 |     1 | medium   |
| D14 | File feedback disappears into More on a narrow toolbar                                                           | apps/guide-stoat/src/steps/32-editor/toolbars.tsx:129 (FileBar)       |     6 |     3 | medium   |
| D15 | New cannot invalidate an Open still waiting for the file picker, so that Open can later replace the new document | apps/guide-stoat/src/steps/32-editor/file.ts:40 (openFromFile)        |     8 |     1 | medium   |
