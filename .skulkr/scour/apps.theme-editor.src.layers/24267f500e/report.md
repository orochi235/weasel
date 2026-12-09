# apps.theme-editor.src.layers: saturation

Repeated blind reviews of the area `apps.theme-editor.src.layers` (5 files, 804 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.09. `skulkr scour report apps.theme-editor.src.layers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   2 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.07 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        2 |        2.7 |    0.7 |    50.0% |       – |
| claude      | Chao2     |        13 |        3 |        5.8 |    2.8 |    92.3% |       – |
| all sources | Chao2     |        16 |        4 |        2.0 |    1.4 |    57.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                     | where                                                           | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|------:|----------|
| D1  | Turning "Varies by <axis>" off and back on rewrites a non-mode variation as a mode variation                                                                               | apps/theme-editor/src/layers/SemanticDrawer.tsx:186 (setVaries) |     2 |     1 | low      |
| D2  | Scale parameter sliders clamp a theme's own value when it falls outside their fixed ranges                                                                                 | apps/theme-editor/src/layers/ScalesLayer.tsx:22 (PARAMS)        |     – |     0 | low      |
| D3  | A negative px value in a scale draws a full-width ladder bar                                                                                                               | apps/theme-editor/src/layers/ScalesLayer.tsx:126 (ScaleSection) |     – |     0 | low      |
| D4  | Turning variation off collapses the rule to the displayed branch, so its other branch values are lost from the draft and are not restored when variation is turned back on | apps/theme-editor/src/layers/SemanticDrawer.tsx:181 (setVaries) |     2 |     1 | low      |
