# renderer.images: saturation

Repeated blind reviews of the area `renderer.images` (11 files, 994 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D30 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr scour report renderer.images` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.15 |    $0.07 |     0.1 |
|   2 | codex  |        8 |   8 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.38 |    $0.05 |     1.7 |
|   3 | codex  |        8 |   4 |       14 |  10 |   4 |       22.3 |    8.3 |    39.7% | $0.33 |    $0.06 |     1.3 |
|   4 | codex  |        7 |   2 |       16 |  10 |   3 |       28.5 |   12.5 |    33.3% | $0.29 |    $0.07 |     1.3 |
|   5 | codex  |        7 |   1 |       17 |  11 |   0 |       61.0 |   44.0 |    32.7% | $0.28 |    $0.08 |     1.3 |
|   6 | codex  |        5 |   0 |       17 |  10 |   1 |       35.8 |   18.8 |    26.0% | $0.26 |    $0.10 |     0.8 |
|   7 | codex  |        6 |   6 |       23 |  16 |   1 |       74.4 |   51.4 |    36.4% | $0.30 |    $0.09 |     1.0 |
|   8 | codex  |        5 |   2 |       25 |  15 |   4 |       49.6 |   24.6 |    29.0% | $0.33 |    $0.09 |     1.3 |
|   9 | codex  |        5 |   1 |       26 |  15 |   2 |       76.0 |   50.0 |    27.4% | $0.33 |    $0.10 |     1.4 |
|  10 | codex  |        5 |   0 |       26 |  14 |   2 |       70.1 |   44.1 |    23.4% | $0.33 |    $0.11 |     1.3 |
|  11 | codex  |        4 |   1 |       27 |  15 |   2 |       78.1 |   51.1 |    23.6% | $0.28 |    $0.12 |     1.1 |
|  12 | codex  |       10 |  10 |       37 |  25 |   2 |      180.2 |  143.2 |    34.2% | $0.51 |    $0.10 |     2.8 |
|  13 | codex  |        8 |   5 |       42 |  27 |   5 |      109.3 |   67.3 |    32.7% | $0.47 |    $0.10 |     2.6 |
|  14 | codex  |        5 |   1 |       43 |  26 |   5 |      105.8 |   62.8 |    29.7% | $0.41 |    $0.11 |     1.9 |
|  15 | codex  |        6 |   1 |       44 |  26 |   4 |      122.9 |   78.9 |    28.0% | $0.41 |    $0.12 |     2.1 |
|  16 | codex  |        7 |   2 |       46 |  27 |   4 |      131.4 |   85.4 |    27.0% | $0.41 |    $0.12 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       47.8 |   28.8 |    30.8% |       – |
| all sources | Chao2     |        17 |       48 |       16.0 |   98.9 |    28.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                             | where                                                                    | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------|
| D1  | A synchronous throw from a custom image loader leaves the cache entry pending forever, so imagePending stays true, imageLoadsSettled has nothing to await, and retryImage skips it | packages/renderer/src/images/imageCache.ts:158                           |     – |     0 | medium   |
| D2  | A sizing load that throws synchronously leaves the vector reraster pending flag stuck                                                                                              | packages/renderer/src/images/imageCache.ts (vector reraster sizing load) |     – |     0 | medium   |
| D3  | A custom image loader that throws synchronously leaves the cache entry pending forever with no work to await                                                                       | packages/renderer/src/images/imageCache.ts:164                           |     1 |     1 | –        |
| D4  | A synchronous loader throw during a vector reraster sizing load leaves the reraster request pending and prevents later sizing requests                                             | packages/renderer/src/images/imageCache.ts:222                           |     1 |     1 | –        |
| D5  | An older SVG decode failure evicts its replacement from the cache                                                                                                                  | packages/renderer/src/images/imageLoader.ts:45 (decodeVector)            |     2 |     5 | low      |
| D6  | Direct SVG loads leave decoded elements cached outside the bitmap budget                                                                                                           | packages/renderer/src/images/imageLoader.ts:40 (decodeVector)            |     2 |     1 | medium   |
| D7  | Bitmaps reused across URLs are charged to the budget once per URL                                                                                                                  | packages/renderer/src/images/imageCache.ts:143 (enforceBudget)           |     2 |     1 | low      |
| D8  | The marker command helpers orient the same head's paint differently                                                                                                                | packages/renderer/src/markerCommands.ts:36 (headCommands)                |     2 |     5 | medium   |
| D9  | A translucent mesh patch cuts into the underlying color along its outline                                                                                                          | packages/renderer/src/meshPaint/bake.ts:162 (composite)                  |     2 |     5 | medium   |
| D10 | An async image-read callback silently loses reads made after its first await                                                                                                       | packages/renderer/src/images/imageReads.ts:15 (imageReadsDuring)         |     2 |     4 | low      |
| D11 | The previous-image field's documentation omits the failed-replacement behavior                                                                                                     | packages/renderer/src/images/imageCache.ts:33 (ImageNodeData)            |     2 |     1 | low      |
| D12 | A failure at one SVG raster scale blocks rerasters at distinct larger scales                                                                                                       | packages/renderer/src/images/imageCache.ts:224 (maybeReraster)           |     2 |     1 | medium   |
| D13 | Failed image URLs accumulate in the cache outside its budget                                                                                                                       | packages/renderer/src/images/imageCache.ts:141 (enforceBudget)           |     3 |     3 | medium   |
| D14 | Capping an SVG's first raster changes the image pattern's natural tile size                                                                                                        | packages/renderer/src/images/imageCache.ts:187 (startLoad)               |     3 |     1 | medium   |
| D15 | A zero-sample benchmark crashes after writing an empty result                                                                                                                      | packages/renderer/src/markerStrokes.bench.ts:66 (sample loop)            |     3 |     1 | low      |
| D16 | A one-texel mesh bake discards every patch                                                                                                                                         | packages/renderer/src/meshPaint/bake.ts:80 (bakeMesh)                    |     3 |     3 | low      |
| D17 | A shared SVG can keep a bitmap too wide for a newly opened renderer                                                                                                                | packages/renderer/src/images/imageCache.ts:223 (maybeReraster)           |     4 |     1 | medium   |
| D18 | A single zoom reversal can permanently pin an oversized SVG raster                                                                                                                 | packages/renderer/src/images/imageCache.ts:221 (maybeReraster)           |     4 |     2 | medium   |
| D19 | A mesh with only invalid colors returns a successful empty bake                                                                                                                    | packages/renderer/src/meshPaint/bake.ts:135 (bakeMesh)                   |     5 |     1 | low      |
| D20 | Switching image loaders changes the rasterizer for SVGs already cached                                                                                                             | packages/renderer/src/images/imageCache.ts:173 (loadInitial)             |     7 |     5 | medium   |
| D21 | A busy thumbnail view repeatedly shrinks an SVG still needed at full size                                                                                                          | packages/renderer/src/images/vectorRaster.ts:69 (rasterTarget)           |     7 |     5 | medium   |
| D22 | Releasing image patterns leaves their source strings in the readiness index                                                                                                        | packages/renderer/src/images/imageCache.ts:350 (releaseImage)            |     7 |     1 | medium   |
| D23 | An SVG already rasterized at its cap can be rasterized again at the same dimensions                                                                                                | packages/renderer/src/images/vectorRaster.ts:31 (createVectorRaster)     |     7 |     1 | low      |
| D24 | Invalid mesh colors still reserve the skipped patch's area in the bake                                                                                                             | packages/renderer/src/meshPaint/bake.ts:85 (bakeMesh)                    |     7 |     1 | low      |
| D25 | Coincident outlines punch holes in overlapping mesh patches                                                                                                                        | packages/renderer/src/meshPaint/bake.ts:166 (composite)                  |     7 |     5 | medium   |
| D26 | SVG re-rasterization can exceed the per-bitmap pixel ceiling                                                                                                                       | packages/renderer/src/images/imageCache.ts:223 (maybeReraster)           |     8 |     3 | low      |
| D27 | A worker can treat a capped SVG raster as larger than it is                                                                                                                        | packages/renderer/src/images/imageCache.ts:237 (maybeReraster)           |     8 |     1 | medium   |
| D28 | Exported line-painted screen markers can distort rounded corners differently from the renderer                                                                                     | packages/renderer/src/markerCommands.ts:131 (placedDraw)                 |     9 |     2 | low      |
| D29 | A transient SVG resize failure disables that raster size for the life of the cache entry                                                                                           | packages/renderer/src/images/imageCache.ts:246 (maybeReraster)           |    11 |     1 | medium   |
| D30 | Replacing an in-flight image leaves existing render waits tied to the discarded request                                                                                            | packages/renderer/src/images/imageCache.ts:302 (imageLoadsSettled)       |    12 |     5 | medium   |
| D31 | A loader can observe a pending image that the settlement API skips                                                                                                                 | packages/renderer/src/images/imageCache.ts:157 (startLoad)               |    12 |     1 | low      |
| D32 | A host name ending in .svg triggers vector rerasterization of a raster image                                                                                                       | packages/renderer/src/images/imageLoader.ts:21 (isVectorImageSrc)        |    12 |     1 | low      |
| D33 | Marker callbacks receive the original width even when a resolved width was supplied                                                                                                | packages/renderer/src/markerCommands.ts:117 (placedMarkerCommands)       |    12 |     5 | medium   |
| D34 | Explicit-size markers survive a zero-width stroke in standalone marker commands                                                                                                    | packages/renderer/src/markerCommands.ts:106 (placedMarkerCommands)       |    12 |     1 | low      |
| D35 | A two-texel bake of the built-in seeded mesh can be entirely transparent                                                                                                           | packages/renderer/src/meshPaint/bake.ts:112 (bakeMesh)                   |    12 |     2 | medium   |
| D36 | An SVG raster can be evicted between its replacement and the next frame                                                                                                            | packages/renderer/src/images/imageCache.ts:110 (enforceBudget)           |    12 |     1 | medium   |
| D37 | A static thumbnail can keep the formerly full-size SVG raster pinned indefinitely                                                                                                  | packages/renderer/src/images/vectorRaster.ts:108 (floorIdle)             |    12 |     1 | medium   |
| D38 | Budget eviction can discard an image adopted during a texture change callback                                                                                                      | packages/renderer/src/images/imageCache.ts:112 (enforceBudget)           |    12 |     3 | low      |
| D39 | Marker benchmark cases leave their renderer resources live across measurements                                                                                                     | packages/renderer/src/markerStrokes.bench.ts:53 (benchmark case loop)    |    12 |     1 | low      |
| D40 | Delegating to the default loader loses an SVG's declared size                                                                                                                      | packages/renderer/src/images/imageCache.ts:143 (loadInitial)             |    13 |     3 | medium   |
| D41 | One successful SVG resize re-enables a resize the loader cannot satisfy                                                                                                            | packages/renderer/src/images/vectorRaster.ts:80 (landVectorRaster)       |    13 |     1 | low      |
| D42 | A worker SVG shrink can get stuck at the old large raster                                                                                                                          | packages/renderer/src/images/vectorRaster.ts:133 (rasterTarget)          |    13 |     1 | medium   |
| D43 | A collapsed mesh patch still takes up space in the bake                                                                                                                            | packages/renderer/src/meshPaint/bake.ts:69 (meshBounds)                  |    13 |     4 | medium   |
| D44 | Fractional bake sizes produce malformed pixel buffers                                                                                                                              | packages/renderer/src/meshPaint/bake.ts:107 (bakeMesh)                   |    13 |     1 | low      |
| D45 | A stalled image load accumulates close callbacks for every subsequently discarded bitmap                                                                                           | packages/renderer/src/images/imageCache.ts:153 (startLoad)               |    14 |     1 | medium   |
| D46 | A sharper SVG request can replace the current raster with a smaller bitmap                                                                                                         | packages/renderer/src/images/imageCache.ts:192 (maybeReraster)           |    15 |     2 | medium   |
| D47 | SVG URLs with surrounding whitespace are not recognized as vector sources, so they miss vector rasterization                                                                       | packages/renderer/src/images/imageLoader.ts:21 (isVectorImageSrc)        |    16 |     1 | low      |
| D48 | A previous SVG serving as a temporary stand-in image can start a new load of its own                                                                                               | packages/renderer/src/images/imageTypes.ts:10 (ImageNodeData)            |    16 |     1 | low      |
