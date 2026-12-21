# apps.guide-stoat.src: saturation

Repeated blind reviews of the area `apps.guide-stoat.src` (6 files, 186 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.26. `skulkr scour report apps.guide-stoat.src` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.20 |    $0.10 |     1.0 |
|   2 | codex  |        3 |   1 |        3 |   1 |   2 |        3.1 |    0.1 |     4.0% | $0.43 |    $0.21 |     1.1 |
|   3 | codex  |        2 |   0 |        3 |   1 |   0 |        3.0 |    0.0 |     0.0% | $0.35 |    $0.33 |     0.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        3 |        3.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         3 |        3 |        3.0 |    0.0 |     0.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                            | where                                                      | first | codex | severity |
|-----|-------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | A failed chapter import leaves the Stoat page blank               | apps/guide-stoat/src/main.tsx:32 (StepPicker)              |     1 |     3 | medium   |
| D2  | The chapter picker is clipped in a narrow viewport                | apps/guide-stoat/src/page.css:18 (.stoat-steps)            |     1 |     3 | low      |
| D3  | Figures with common non-Latin labels depend on the viewer's fonts | apps/guide-stoat/src/figure/main.ts:15 (figure font setup) |     2 |     1 | medium   |
