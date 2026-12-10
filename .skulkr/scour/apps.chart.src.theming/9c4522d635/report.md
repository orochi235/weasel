# apps.chart.src.theming: saturation

Repeated blind reviews of the area `apps.chart.src.theming` (27 files, 1225 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). No new defect is expected. `skulkr scour report apps.chart.src.theming` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.21 |    $0.37 |     0.1 |
|   3 | codex  |        1 |   0 |        1 |   0 |   0 |        1.0 |    0.0 |     0.0% | $0.21 |    $0.58 |     0.2 |
|   4 | codex  |        1 |   0 |        1 |   0 |   0 |        1.0 |    0.0 |     0.0% | $0.13 |    $0.71 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         4 |        1 |        4.0 |    0.0 |     0.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                       | where                                   | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------|------:|------:|----------|
| D1  | Canceling a theme edit restores a recorded history index and drops redo, so it also undoes and discards an unrelated chart edit committed during the preview | apps/chart/src/theme/useThemeEdit.ts:79 |     1 |     4 | medium   |
