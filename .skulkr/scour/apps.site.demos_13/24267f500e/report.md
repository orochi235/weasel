# apps.site.demos_13: saturation

Repeated blind reviews of the area `apps.site.demos_13` (12 files, 944 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.79). The next defect should cost about $0.16. `skulkr scour report apps.site.demos_13` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.14 |     0.1 |
|   3 | codex  |        0 |   0 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.00 |    $0.14 |     0.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        2 |        2.8 |    0.8 |    60.0% |       – |
| all sources | Chao2     |         4 |        2 |        3.0 |    0.8 |    60.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                             | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------|------:|------:|----------|
| D1  | Eraser tests dots against individual pointer samples only, so dots between widely spaced samples survive an erase stroke             | apps/site/demos/SharedBrushSizeDemo.tsx:74        |     1 |     1 | low      |
| D2  | Changing skin falloff during playback rebinds the rig and restarts both looping tracks at the straight pose, snapping both arms back | apps/site/demos/SkinDemo.tsx:72 (playback effect) |     2 |     1 | –        |
