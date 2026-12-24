# stroke.trim: saturation

Repeated blind reviews of the area `stroke.trim` (10 files, 888 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D16 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr scour report stroke.trim` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        8 |   7 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $0.32 |    $0.04 |     2.6 |
|   3 | codex  |        7 |   1 |        9 |   3 |   5 |        9.6 |    0.6 |     7.0% | $0.31 |    $0.07 |     2.5 |
|   4 | codex  |       11 |   5 |       14 |   7 |   2 |       23.2 |    9.2 |    21.8% | $0.41 |    $0.07 |     2.8 |
|   5 | codex  |        9 |   1 |       15 |   7 |   1 |       23.4 |    8.4 |    18.1% | $0.37 |    $0.09 |     2.2 |
|   6 | codex  |        6 |   6 |       21 |  13 |   1 |       53.5 |   32.5 |    30.0% | $0.35 |    $0.08 |     1.6 |
|   7 | codex  |        4 |   0 |       21 |   9 |   5 |       27.9 |    6.9 |    16.5% | $0.33 |    $0.10 |     1.4 |
|   8 | codex  |        6 |   2 |       23 |  10 |   3 |       37.6 |   14.6 |    17.7% | $0.34 |    $0.11 |     1.6 |
|   9 | codex  |        5 |   2 |       25 |  12 |   2 |       57.0 |   32.0 |    20.2% | $0.41 |    $0.11 |     2.0 |
|  10 | codex  |        4 |   0 |       25 |  11 |   2 |       52.2 |   27.2 |    17.3% | $0.35 |    $0.13 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       10 |       12.4 |    2.4 |    14.2% |       – |
| all sources | Chao2     |        11 |       25 |       10.0 |   27.5 |    17.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                           | where                                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Native-stroke SVG export drops cap dots that the canvas preserves within the selected trim span. | packages/stroke/src/trim/trimmedPath.ts:43                                 |     1 |     5 | medium   |
| D2  | Clipping drops zero-length subpaths at the trim window boundaries.                               | packages/stroke/src/trim/clipWindow.ts:38 (clipWindow)                     |     2 |     4 | medium   |
| D3  | Rebuilding trim ends drops round and square dash dots.                                           | packages/stroke/src/trim/clipWindow.ts:118 (drawSpan)                      |     2 |     4 | medium   |
| D4  | Clipping at the zero seam retains a miter at the newly cut endpoint.                             | packages/stroke/src/trim/clipWindow.ts:63 (clipWindow)                     |     2 |     4 | medium   |
| D5  | Recomputing symmetric vertex widths leaves a stale sideways offset.                              | packages/stroke/src/tessellate/vertexWidths.ts:79 (populatePolylineWidths) |     2 |     4 | medium   |
| D6  | Trim window precision loss collapses short runs after a long subpath.                            | packages/stroke/src/trim/clipRibbon.ts:145 (clipRibbon)                    |     2 |     3 | low      |
| D7  | A sync before the initial stamp can attribute benchmark timings to the wrong commit.             | packages/stroke/src/wideStrokeUnion.bench.ts:50 (benchmark setup)          |     2 |     1 | low      |
| D8  | Rebuilding a trim end can throw when the last point is nearly coincident.                        | packages/stroke/src/trim/clipWindow.ts:182 (sliced)                        |     2 |     3 | medium   |
| D9  | Opening a direction-split loop puts the closing anchor on an unused zero-length edge.            | packages/stroke/src/trim/windowPolylines.ts:119 (opened)                   |     3 |     1 | medium   |
| D10 | Reconstructed cut caps vanish at large local coordinates                                         | packages/stroke/src/trim/clipWindow.ts:199 (capAt)                         |     4 |     1 | low      |
| D11 | A tapered corner changes join shape when it enters the trim overlap strip                        | packages/stroke/src/trim/clipWindow.ts:118 (drawSpan)                      |     4 |     1 | medium   |
| D12 | An explicit closing anchor loses its width                                                       | packages/stroke/src/tessellate/vertexWidths.ts:56 (populatePolylineWidths) |     4 |     1 | medium   |
| D13 | The benchmark's own output prevents subsequent clean-commit attribution                          | packages/stroke/src/wideStrokeUnion.bench.ts:43 (top-level benchmark)      |     4 |     2 | low      |
| D14 | A snapped start inset shifts the measure of the entire clipped run                               | packages/stroke/src/trim/clipRibbon.ts:138 (clipRibbon)                    |     4 |     1 | low      |
| D15 | The shader path can hide an untrimmed compound stroke made entirely of dots.                     | packages/stroke/src/trim/clipWindow.ts:40 (clipWindow)                     |     5 |     1 | medium   |
| D16 | A trim drops zero-length dashes that sit exactly on its cut                                      | packages/stroke/src/trim/clipWindow.ts:177 (drawSpan)                      |     6 |     5 | medium   |
| D17 | A cut at a dash start loses its round or square cap with the default seam                        | packages/stroke/src/trim/clipWindow.ts:180 (drawSpan)                      |     6 |     3 | medium   |
| D18 | A curve cut that projects to the first point leaves the exact start uncut                        | packages/stroke/src/trim/windowPolylines.ts:70 (windowPolylines)           |     6 |     3 | medium   |
| D19 | Revisited coordinates can shift the clipped ribbon's inset measure                               | packages/stroke/src/trim/clipRibbon.ts:186 (runStart)                      |     6 |     4 | medium   |
| D20 | A nonzero trimmed curve flattened to a point is treated as a dot                                 | packages/stroke/src/trim/windowPolylines.ts:49 (windowPolylines)           |     6 |     4 | medium   |
| D21 | Width interpolation reads the first width for every unannotated point                            | packages/stroke/src/tessellate/vertexWidths.ts:27 (populatePolylineWidths) |     6 |     1 | medium   |
| D22 | A cut inside a flattened reversal includes a dot outside the trim                                | packages/stroke/src/trim/windowPolylines.ts:40 (windowPolylines)           |     8 |     1 | medium   |
| D23 | Moving only a trim's end changes its dash phase at the fixed start                               | packages/stroke/src/trim/windowPolylines.ts:77 (windowPolylines)           |     8 |     2 | medium   |
| D24 | A short curve trim paints through dash gaps                                                      | packages/stroke/src/trim/clipWindow.ts:207 (drawStretch)                   |     9 |     1 | low      |
| D25 | A trim can shift every downstream dash when the corrected phase is negative                      | packages/stroke/src/trim/windowPolylines.ts:78 (windowPolylines)           |     9 |     1 | low      |
