# apps.draw.src.shell: saturation

Repeated blind reviews of the area `apps.draw.src.shell` (10 files, 993 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.79. `skulkr scour report apps.draw.src.shell` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $1.22 |        – |     2.3 |
|   2 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.44 |        – |     1.2 |
|   3 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.23 |        – |     0.9 |
|   4 | claude |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.52 |    $2.41 |     1.4 |
|   5 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.46 |    $2.86 |     1.4 |
|   6 | codex  |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.21 |    $3.07 |     0.1 |
|   7 | codex  |        1 |   1 |        2 |   2 |   0 |        2.9 |    0.9 |    75.0% | $0.22 |    $1.64 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude         | Chao2     |         5 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |         8 |        2 |        7.0 |    1.0 |    77.8% |       – |
| claude × codex | Chapman   |         – |        2 |        3.0 |    1.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                            | where                                                          | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Re-showing the loupe leaves its color readout empty and Copy disabled while the lens reads a color                                                                | apps/draw/src/LoupeProvider.tsx:96 (LoupeProvider, setVisible) |     4 |      1 |     0 | medium   |
| D2  | Layers panel's synthetic `__background__` row id can collide with a real scene node id, so selecting that node shows document properties and clears the selection | apps/draw/src/LayersPanel.tsx:19, :91 (LayersPanel)            |     7 |      0 |     1 | –        |
