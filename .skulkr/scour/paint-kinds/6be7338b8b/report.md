# paint-kinds: saturation

Repeated blind reviews of the area `paint-kinds` (13 files, 603 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.65. `skulkr scour report paint-kinds` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.2 |
|   2 | claude |        2 |   2 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $1.12 |    $0.26 |     1.8 |
|   3 | claude |        2 |   2 |        7 |   7 |   0 |       21.0 |   14.0 |    85.7% | $1.14 |    $0.35 |     1.9 |
|   4 | claude |        2 |   2 |        9 |   9 |   0 |       36.0 |   27.0 |    92.3% | $0.73 |    $0.35 |     1.7 |
|   5 | claude |        2 |   1 |       10 |   9 |   1 |       24.4 |   14.4 |    77.5% | $0.77 |    $0.39 |     1.8 |
|   6 | claude |        2 |   1 |       11 |   9 |   2 |       27.9 |   16.9 |    63.6% | $1.06 |    $0.45 |     1.7 |
|   7 | claude |        2 |   0 |       11 |   7 |   4 |       16.3 |    5.3 |    39.2% | $0.78 |    $0.53 |     1.8 |
|   8 | claude |        2 |   0 |       11 |   7 |   2 |       21.7 |   10.7 |    38.1% | $0.90 |    $0.61 |     1.8 |
|   9 | claude |        2 |   0 |       11 |   6 |   3 |       16.3 |    5.3 |    28.1% | $0.79 |    $0.68 |     1.7 |
|  10 | claude |        2 |   1 |       12 |   7 |   2 |       23.0 |   11.0 |    31.3% | $0.75 |    $0.68 |     1.8 |
|  11 | claude |        1 |   0 |       12 |   7 |   2 |       23.1 |   11.1 |    30.1% | $0.88 |    $0.76 |     1.4 |
|  12 | claude |        1 |   0 |       12 |   6 |   3 |       17.5 |    5.5 |    23.9% | $0.64 |    $0.81 |     1.4 |
|  13 | claude |        2 |   1 |       13 |   7 |   2 |       24.3 |   11.3 |    26.7% | $1.16 |    $0.84 |     2.1 |
|  14 | claude |        1 |   0 |       13 |   7 |   2 |       24.4 |   11.4 |    25.8% | $0.58 |    $0.88 |     1.3 |
|  15 | claude |        3 |   1 |       14 |   8 |   1 |       27.1 |   13.1 |    27.1% | $0.91 |    $0.88 |     2.3 |
|  16 | claude |        1 |   0 |       14 |   7 |   2 |       25.5 |   11.5 |    22.5% | $0.96 |    $0.95 |     2.4 |
|  17 | claude |        1 |   1 |       15 |   8 |   2 |       30.1 |   15.1 |    25.0% | $0.89 |    $0.95 |     1.3 |
|  18 | claude |        3 |   2 |       17 |   9 |   3 |       29.8 |   12.8 |    25.5% | $0.73 |    $0.88 |     1.5 |
|  19 | claude |        2 |   1 |       18 |   9 |   4 |       27.6 |    9.6 |    23.8% | $0.92 |    $0.88 |     1.5 |
|  20 | claude |        2 |   0 |       18 |   9 |   2 |       37.2 |   19.2 |    23.1% | $0.72 |    $0.92 |     1.5 |
|  21 | claude |        2 |   0 |       18 |   8 |   3 |       28.2 |   10.2 |    19.3% | $0.76 |    $0.97 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         5 |        4 |        4.0 |    0.0 |     6.7% |       – |
| all sources    | Chao2     |        21 |       18 |       21.0 |   15.0 |    45.5% |       – |
| codex × claude | Chapman   |         – |       18 |       33.0 |   15.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                      | where                                                                                                                                | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Removal notifies subscribers before dropDraw, so editor and draw registrations disagree inside the notification                                                             | packages/paint-kinds/src/paintKinds.ts:152                                                                                           |     1 |     1 |      0 | low      |
| D2  | Declaring a loader never notifies paintKindRegistry, so a mounted usePaintKind for that id never loads it                                                                   | packages/paint-kinds/src/paintKinds.ts:173                                                                                           |     1 |     1 |      0 | low      |
| D3  | Gradient colorOf takes the first duplicate start stop while sampling takes the last, seeding the wrong color                                                                | packages/paint-kinds/src/paintKinds.ts:98 (colorOf)                                                                                  |     1 |     1 |      3 | low      |
| D4  | seedTile('chunks', …) seeds a fully transparent ground, so the ground the comment requires is never present                                                                 | packages/paint-kinds/src/paintKinds.ts:79 (seedTile)                                                                                 |     2 |     0 |      3 | medium   |
| D5  | nativeSvgKind decides by kind name, so an override of a native kind registered with registerPaintKind is never serialized through its own toSvg                             | packages/paint-kinds/src/svgNative.ts:11 (nativeSvgKind)                                                                             |     2 |     0 |      1 | low      |
| D6  | Gradient seed treats only exact white as white, so a near-white color seeds an invisible white-to-white ramp                                                                | packages/paint-kinds/src/paintKinds.ts:105 (twoStopRamp)                                                                             |     3 |     0 |      5 | low      |
| D7  | The image and texture entries' seed returns a hatch paint, which breaks the seed contract                                                                                   | packages/paint-kinds/src/paintKinds.ts:44 (BUILTINS image/texture seed)                                                              |     3 |     0 |      4 | low      |
| D8  | A mesh paint missing `patches` or a gradient missing `stops` makes withPaintKind throw, while colorOf on the same paint tolerates the gap                                   | packages/paint-kinds/src/meshKind.ts:25 (meshGradientKind.stopsOf); packages/paint-kinds/src/paintKinds.ts:89 (gradientKind stopsOf) |     4 |     0 |      3 | low      |
| D9  | Mesh kind's colorOf reads the first patch even when the renderer skips that patch as invalid                                                                                | packages/paint-kinds/src/meshKind.ts:23 (meshGradientKind.colorOf)                                                                   |     4 |     0 |      1 | low      |
| D10 | derivedList duplicates registry's createValuesReader instead of using it                                                                                                    | packages/paint-kinds/src/paintKinds.ts:190 (derivedList / allKinds)                                                                  |     5 |     0 |      2 | low      |
| D11 | getPaintKind starts a warm on every lookup of a kind whose draw half is registered but has no paint-kinds entry                                                             | packages/paint-kinds/src/paintKinds.ts:186 (getPaintKind)                                                                            |     6 |     0 |      1 | low      |
| D12 | tilePreviewSvg drops a chunks tile's own bg, so the preview shows no ground where the renderer draws one                                                                    | packages/paint-kinds/src/tileSvg.ts:42 (tilePreviewSvg)                                                                              |    10 |     0 |      1 | low      |
| D13 | The lazy mesh-gradient kind joins the kind list wherever its first lookup happens, so built-ins-first ordering breaks and kind-bar order shifts at runtime                  | packages/paint-kinds/src/paintKinds.ts:198 (listPaintKinds / allKinds), LAZY_BUILTINS at :118                                        |    13 |     0 |      2 | medium   |
| D14 | A lazy kind whose load finished while an override held its id never registers after the override is disposed                                                                | packages/paint-kinds/src/paintKinds.ts:180 (getPaintKind), via registerPaintKindLoader at :167                                       |    15 |     0 |      1 | medium   |
| D15 | A loader disposer run after _reseedPaintKinds deletes the reseeded loader's count, so getPaintKind stops starting that load                                                 | packages/paint-kinds/src/paintKinds.ts:203 (registerPaintKindLoader disposer)                                                        |    17 |     0 |      3 | low      |
| D16 | Mesh toSvg throws on malformed meshes (missing or invalid patches) that colorOf and stopsOf were written to tolerate                                                        | packages/paint-kinds/src/meshKind.ts:29 (meshGradientKind.toSvg)                                                                     |    18 |     0 |      4 | medium   |
| D17 | The lazy built-in mesh-gradient kind is missing from listPaintKinds and listGradientKinds until something else triggers its load, so the editor's kind lists don't offer it | packages/paint-kinds/src/paintKinds.ts:218-236 (listPaintKinds, listGradientKinds)                                                   |    18 |     0 |      1 | medium   |
| D18 | Gradient colorOf picks the last of several tied lowest stops when their offset is above 0, but the renderer paints the first of them there, so the seeded color is wrong    | packages/paint-kinds/src/paintKinds.ts:98 (firstStop)                                                                                |    19 |     0 |      2 | low      |
