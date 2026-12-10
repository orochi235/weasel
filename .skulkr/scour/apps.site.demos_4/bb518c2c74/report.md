# apps.site.demos_4: saturation

Repeated blind reviews of the area `apps.site.demos_4` (21 files, 2193 lines) at the frozen commit
`bb518c2c74`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.87. `skulkr scour report apps.site.demos_4` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $1.09 |        – |     2.0 |
|   2 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.22 |        – |     1.0 |
|   3 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.28 |        – |     1.2 |
|   4 | claude |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.51 |    $2.10 |     1.7 |
|   5 | claude |        4 |   3 |        4 |   3 |   1 |        5.2 |    1.2 |    51.4% | $0.75 |    $0.71 |     2.0 |
|   6 | codex  |        0 |   0 |        4 |   3 |   1 |        5.3 |    1.3 |    52.9% | $0.21 |    $0.77 |     0.1 |
|   7 | codex  |        1 |   1 |        5 |   4 |   1 |        7.6 |    2.6 |    61.5% | $0.14 |    $0.64 |     0.1 |
|   8 | codex  |        1 |   0 |        5 |   4 |   0 |       10.3 |    5.3 |    52.2% | $0.14 |    $0.67 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         5 |        4 |        5.2 |    1.2 |    51.4% |       – |
| codex          | Chao2     |         3 |        2 |        2.7 |    0.7 |    50.0% |       – |
| all sources    | Chao2     |         8 |        5 |        8.0 |    5.3 |    52.2% |       – |
| claude × codex | Chapman   |         – |        5 |        6.5 |    1.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                        | where                                                                                 | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Gesture pad stays stuck mid-press after losing pointer capture without a release                                              | apps/site/demos/GestureGrammarDemo.tsx:181 (GestureGrammarDemo, pad pointer handlers) |     4 |      2 |     1 | low      |
| D2  | Escape and window blur never cancel a drag, rect, radial or click-vs-drag gesture, though the demo says they do               | apps/site/demos/GesturesDemo.tsx:77 (canceled / onPointerDown routing)                |     5 |      1 |     0 | low      |
| D3  | A missed pointer release leaves the canvas locked mid-gesture until the mode changes                                          | apps/site/demos/GesturesDemo.tsx:177 (onPointerDown)                                  |     5 |      1 |     0 | low      |
| D4  | Two quick drags on the pad are logged as a doubleclick                                                                        | apps/site/demos/GestureGrammarDemo.tsx:217 (onDoubleClick)                            |     5 |      1 |     0 | low      |
| D5  | A rejected HUD bitmap promise leaves the image widgets and flip button uncreated, with empty cells and an unhandled rejection | apps/site/demos/HudGalleryDemo.tsx:68                                                 |     7 |      0 |     1 | low      |
