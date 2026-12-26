# renderer.part1_5: saturation

Repeated blind reviews of the area `renderer.part1_5` (7 files, 556 lines) at the frozen commit
`3d5bd2e39a`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.59. `skulkr scour report renderer.part1_5` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.34 |    $0.09 |     2.7 |
|   2 | codex  |        3 |   2 |        6 |   5 |   1 |        8.5 |    2.5 |    51.0% | $0.39 |    $0.12 |     2.2 |
|   3 | codex  |        4 |   3 |        9 |   7 |   2 |       17.2 |    8.2 |    49.5% | $0.48 |    $0.14 |     2.8 |
|   4 | codex  |        4 |   1 |       10 |   6 |   3 |       14.5 |    4.5 |    30.0% | $0.53 |    $0.17 |     2.9 |
|   5 | codex  |        3 |   0 |       10 |   6 |   1 |       16.0 |    6.0 |    30.8% | $0.40 |    $0.21 |     2.0 |
|   6 | codex  |        2 |   0 |       10 |   6 |   1 |       16.3 |    6.3 |    28.1% | $0.37 |    $0.25 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       10 |       16.3 |    6.3 |    28.1% |       – |
| all sources | Chao2     |         6 |       10 |        6.0 |    6.3 |    28.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                          | where                                                                                                                 | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Placed marker commands disagree with live rendering at rounded mid-marker vertices              | packages/renderer/src/markerCommands.ts:119 (placedMarkerCommands)                                                    |     1 |     1 | medium   |
| D2  | Exporting only own-paint marker commands loses fill-before-outline ordering                     | packages/renderer/src/markerCommands.ts:123 (placedMarkerCommands)                                                    |     1 |     5 | medium   |
| D3  | The marker benchmark silently runs every case when the filter value is missing                  | packages/renderer/src/markerStrokes.bench.ts:18 (arg)                                                                 |     1 |     2 | low      |
| D4  | Marker command helpers accept unresolved screen sizes as world sizes                            | packages/renderer/src/markerCommands.ts:107 (placedMarkerCommands)                                                    |     1 |     3 | medium   |
| D5  | The benchmark reports the upper middle sample as the median                                     | packages/renderer/src/markerStrokes.bench.ts:71 (sample reporting)                                                    |     2 |     1 | low      |
| D6  | A one-texel mesh bake samples a bounding-box corner                                             | packages/renderer/src/meshPaint/bake.ts:113 (bakeMesh)                                                                |     2 |     1 | low      |
| D7  | A nonempty mesh patch can disappear when it falls between bake texel centers                    | packages/renderer/src/meshPaint/bake.ts:127 (bakeMesh)                                                                |     3 |     4 | medium   |
| D8  | A zero-width outline produces a marker command with no ink                                      | packages/renderer/src/markerCommands.ts:71 (drawsFor)                                                                 |     3 |     1 | low      |
| D9  | The benchmark can consume the next flag as the output filename when the output value is missing | packages/renderer/src/markerStrokes.bench.ts:19 (arg)                                                                 |     3 |     1 | low      |
| D10 | Marker paint is cached before its bounds conversion is available                                | packages/renderer/src/markerCommands.ts:28 (resolvePaint), packages/renderer/src/markerCommands.ts:61 (shapeDrawsFor) |     4 |     1 | medium   |
