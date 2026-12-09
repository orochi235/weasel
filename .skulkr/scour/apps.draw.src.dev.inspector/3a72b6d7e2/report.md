# apps.draw.src.dev.inspector: saturation

Repeated blind reviews of the area `apps.draw.src.dev.inspector` (22 files, 1788 lines) at the frozen commit
`3a72b6d7e2`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.52. `skulkr scour report apps.draw.src.dev.inspector` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.59 |    $0.80 |     2.8 |
|   2 | claude |        1 |   1 |        3 |   2 |   1 |        3.3 |    0.3 |    25.0% | $0.82 |    $0.80 |     2.0 |
|   3 | claude |        1 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |     8.3% | $0.89 |    $1.10 |     2.1 |
|   4 | claude |        1 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |     8.6% | $1.28 |    $1.53 |     2.7 |
|   5 | claude |        1 |   0 |        3 |   0 |   2 |        3.0 |    0.0 |     0.0% | $1.45 |    $2.01 |     2.9 |
|   6 | codex  |        0 |   0 |        3 |   0 |   2 |        3.0 |    0.0 |     0.0% | $0.21 |    $2.08 |     0.1 |
|   7 | codex  |        1 |   1 |        4 |   1 |   2 |        4.2 |    0.2 |     6.7% | $0.22 |    $1.62 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         5 |        3 |        3.0 |    0.0 |     0.0% |       – |
| codex          | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |         7 |        4 |        7.0 |    3.0 |    42.9% |       – |
| claude × codex | Chapman   |         – |        4 |        7.0 |    3.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                  | where                                                            | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | The Tokens page's Gesture set lists route-grammar names, not the gesture names the inspector shows                      | apps/draw/src/dev/badgeTokens.ts:52 (gestureTokenSet)            |     1 |      2 |     0 | low      |
| D2  | Back/forward to a hash whose entry isn't in the tree keeps showing the previous entry                                   | apps/draw/src/dev/RegistryInspector.tsx:131 (hashchange handler) |     1 |      4 |     0 | low      |
| D3  | After a hash change to an entry that never resolves, the hash-mirror effect stops writing the selection back to the URL | apps/draw/src/dev/RegistryInspector.tsx:127 (hash-mirror effect) |     2 |      2 |     0 | low      |
| D4  | Toolkit link URL parser keeps duplicate preset names, so the canvas gets a preset list the switches cannot show         | apps/draw/src/dev/ToolkitBuilder.tsx:39 (URL parser)             |     7 |      0 |     1 | –        |
