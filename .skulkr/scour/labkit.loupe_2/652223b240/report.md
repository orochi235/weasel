# labkit.loupe_2: saturation

Repeated blind reviews of the area `labkit.loupe_2` (1 file, 125 lines) at the frozen commit
`652223b240`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.73). The next defect should cost about $0.33. `skulkr scour report labkit.loupe_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.26 |    $0.05 |     0.7 |
|   2 | codex  |        5 |   1 |        6 |   2 |   4 |        6.3 |    0.3 |     4.0% | $0.26 |    $0.09 |     0.7 |
|   3 | codex  |        4 |   0 |        6 |   1 |   2 |        6.2 |    0.2 |     2.4% | $0.24 |    $0.13 |     0.6 |
|   4 | codex  |        3 |   0 |        6 |   1 |   2 |        6.2 |    0.2 |     2.5% | $0.24 |    $0.17 |     0.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |        9 |        9.6 |    0.6 |     5.8% |       – |
| all sources | Chao2     |         9 |        9 |        4.0 |    0.6 |     5.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                          | where                                                       | first | codex | severity |
|-----|---------------------------------------------------------------------------------|-------------------------------------------------------------|------:|------:|----------|
| D1  | A connected canvas from another document can be sampled using the wrong bounds. | packages/labkit/src/loupe/sourceLens.ts:47                  |     – |     0 | low      |
| D2  | A custom source's video frame is cropped using its element dimensions           | packages/labkit/src/loupe/sourceLens.ts:92 (drawSourceLens) |     – |     0 | low      |
| D3  | A connected canvas with no content area is sampled as if it filled the host     | packages/labkit/src/loupe/sourceLens.ts:53 (sourceBoxIn)    |     – |     0 | medium   |
| D4  | A canvas inside a same-origin iframe is measured in the wrong viewport          | packages/labkit/src/loupe/sourceLens.ts:59 (sourceBoxIn)    |     1 |     4 | medium   |
| D5  | A flattened lens host produces an invalid source rectangle                      | packages/labkit/src/loupe/sourceLens.ts:60 (sourceBoxIn)    |     1 |     4 | low      |
| D6  | A visibility-hidden canvas still supplies pixels to a separate lens             | packages/labkit/src/loupe/sourceLens.ts:59 (sourceBoxIn)    |     1 |     4 | medium   |
| D7  | Letterboxed canvases map the reticle to the wrong backing pixel                 | packages/labkit/src/loupe/sourceLens.ts:59 (sourceBoxIn)    |     1 |     2 | medium   |
| D8  | Mirrored canvases show pixels from the opposite side of the reticle             | packages/labkit/src/loupe/sourceLens.ts:61 (sourceBoxIn)    |     1 |     1 | medium   |
| D9  | A rounded-up lens backing store can retain pixels after the frame disappears    | packages/labkit/src/loupe/sourceLens.ts:92 (drawSourceLens) |     2 |     2 | low      |
