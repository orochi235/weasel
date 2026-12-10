# apps.site.demos.text: saturation

Repeated blind reviews of the area `apps.site.demos.text` (9 files, 910 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). The next defect should cost about $0.47. `skulkr scour report apps.site.demos.text` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.14 |     0.1 |
|   3 | codex  |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    16.7% | $0.13 |    $0.20 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        2 |        2.0 |    0.0 |    20.0% |       – |
| all sources | Chao2     |         4 |        2 |        3.0 |    0.0 |    20.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                     | where                                   | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------|-----------------------------------------|------:|------:|----------|
| D1  | Editing an unrelated symmetry setting writes the panel's rounded center and angle back, moving or rotating the pattern     | apps/site/demos/SymmetryLabDemo.tsx:153 |     1 |     1 | low      |
| D2  | An invalid SVG edit clears the last valid preview and edited scene because the parser's error result is accepted as loaded | apps/site/demos/SvgDemo.tsx:80, :115    |     2 |     2 | low      |
