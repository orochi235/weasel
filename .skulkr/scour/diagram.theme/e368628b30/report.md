# diagram.theme: saturation

Repeated blind reviews of the area `diagram.theme` (10 files, 1097 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.62. `skulkr scour report diagram.theme` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        2 |   1 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.14 |    $0.15 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        2 |        2.0 |    0.0 |    11.1% |       – |
| all sources | Chao2     |         2 |        2 |        2.0 |    0.0 |    11.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                       | where                                                  | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------|------:|------:|----------|
| D1  | A theme that changes only the font family skips body relayout, so text is drawn into boxes measured for the old face                                                         | packages/diagram/src/theme/applyTheme.ts:50 (writeAll) |     1 |     2 | medium   |
| D2  | Applying a theme to an existing scene carries only stroke color, width and dash into connectors, so existing connectors keep old markers/trim while new ones use the theme's | packages/diagram/src/theme/themeWrites.ts:175          |     2 |     1 | low      |
