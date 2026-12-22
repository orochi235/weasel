# renderer.images: saturation

Repeated blind reviews of the area `renderer.images` (9 files, 994 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report renderer.images` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       19 |       47.3 |   28.3 |    29.9% |       – |
| all sources | Chao2     |         7 |       19 |        6.0 |   28.3 |    29.9% |       – |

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
