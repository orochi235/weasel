# apps.guide-stoat.src.steps.31-themes_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.31-themes_2` (12 files, 1011 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.11). The next defect should cost about $0.17. `skulkr scour report apps.guide-stoat.src.steps.31-themes_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.24 |    $0.05 |     1.5 |
|   2 | codex  |        4 |   1 |        6 |   3 |   3 |        6.8 |    0.8 |    11.1% | $0.45 |    $0.11 |     1.9 |
|   3 | codex  |        4 |   0 |        6 |   1 |   3 |        6.1 |    0.1 |     1.9% | $0.34 |    $0.17 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        6 |        6.1 |    0.1 |     1.9% |       – |
| all sources | Chao2     |         3 |        6 |        3.0 |    0.1 |     1.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                               | where                                                                     | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Connect can snap to a center its drop picker will reject                                             | apps/guide-stoat/src/steps/31-themes/connect.ts:71 (connectAction.start)  |     1 |     2 | medium   |
| D2  | Modified handle clicks are claimed without a matching binding                                        | apps/guide-stoat/src/steps/31-themes/connect.ts:122 (connectContribution) |     1 |     2 | low      |
| D3  | Resizing through the overview bypasses Stoat's minimum box size                                      | apps/guide-stoat/src/steps/31-themes/Stoat.tsx:263 (StoatEditor)          |     1 |     3 | medium   |
| D4  | The paint controls remain editable when a selected box is locked                                     | apps/guide-stoat/src/steps/31-themes/StylePanel.tsx:32 (PaintRow)         |     1 |     1 | low      |
| D5  | Hiding a page in the tree leaves its paper visible                                                   | apps/guide-stoat/src/steps/31-themes/Stoat.tsx:127 (StoatEditor)          |     1 |     3 | medium   |
| D6  | A hidden box still attracts a connection drag because its center is still collected as a snap target | apps/guide-stoat/src/steps/31-themes/centers.ts:16 (BOX_CENTERS.collect)  |     2 |     2 | medium   |
