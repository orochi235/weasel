# renderer.cache: saturation

Repeated blind reviews of the area `renderer.cache` (12 files, 1383 lines) at the frozen commit
`0269be874a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.29. `skulkr scour report renderer.cache` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.18 |    $0.06 |     0.2 |
|   2 | claude |        0 |   0 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $1.13 |    $0.44 |     2.6 |
|   3 | claude |        1 |   1 |        4 |   4 |   0 |        8.0 |    4.0 |    75.0% | $1.92 |    $0.81 |     3.7 |
|   4 | claude |        2 |   1 |        5 |   4 |   1 |        7.3 |    2.3 |    57.1% | $1.52 |    $0.95 |     4.1 |
|   5 | claude |        1 |   0 |        5 |   4 |   0 |        9.8 |    4.8 |    49.0% | $1.83 |    $1.32 |     4.5 |
|   6 | codex  |        1 |   0 |        5 |   3 |   1 |        6.3 |    1.3 |    33.1% | $0.01 |    $1.32 |     0.1 |
|   7 | codex  |        8 |   7 |       12 |  10 |   1 |       31.3 |   19.3 |    60.5% | $0.31 |    $0.58 |     1.8 |
|   8 | codex  |       10 |   5 |       17 |  12 |   3 |       38.0 |   21.0 |    43.1% | $0.38 |    $0.43 |     2.5 |
|   9 | codex  |        4 |   4 |       21 |  16 |   3 |       58.9 |   37.9 |    50.9% | $0.43 |    $0.37 |     1.8 |
|  10 | codex  |        4 |   1 |       22 |  14 |   6 |       36.7 |   14.7 |    37.6% | $0.54 |    $0.37 |     2.0 |
|  11 | codex  |        4 |   1 |       23 |  14 |   5 |       40.8 |   17.8 |    34.4% | $0.41 |    $0.38 |     1.7 |
|  12 | codex  |        4 |   0 |       23 |  13 |   5 |       38.5 |   15.5 |    28.9% | $0.53 |    $0.40 |     2.3 |
|  13 | codex  |        7 |   5 |       28 |  18 |   4 |       65.4 |   37.4 |    35.4% | $0.41 |    $0.34 |     1.7 |
|  14 | codex  |        4 |   2 |       30 |  19 |   5 |       63.5 |   33.5 |    34.5% | $0.46 |    $0.34 |     1.9 |
|  15 | codex  |        5 |   1 |       31 |  19 |   5 |       64.7 |   33.7 |    31.6% | $0.53 |    $0.34 |     2.5 |
|  16 | codex  |        3 |   2 |       33 |  21 |   5 |       74.3 |   41.3 |    33.4% | $0.52 |    $0.34 |     2.4 |
|  17 | codex  |        3 |   2 |       35 |  23 |   5 |       84.8 |   49.8 |    35.0% | $0.53 |    $0.33 |     2.4 |
|  18 | codex  |        5 |   2 |       37 |  22 |   8 |       65.6 |   28.6 |    30.1% | $0.53 |    $0.33 |     2.4 |
|  19 | codex  |        7 |   2 |       39 |  21 |   9 |       62.2 |   23.2 |    26.0% | $0.70 |    $0.33 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |       11 |       13.3 |    2.3 |    17.2% |       – |
| all sources    | Chao2     |        19 |       39 |       19.0 |   23.2 |    26.0% |       – |
| codex × claude | Chapman   |         – |       39 |       39.0 |    0.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                    | where                                                                                                                                          | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Failed page allocation leaves a phantom page claim in `pages`, so later uploads collide and texture(id) has nothing to bind                               | packages/renderer/src/cache/GLTextureCache.ts:146                                                                                              |     1 |     1 |      0 | low      |
| D2  | Image cache reused after disposal is never re-added to `live`, so releaseImageSource and the latest-frame query miss its new texture                      | packages/renderer/src/cache/GLImageCache.ts:156                                                                                                |     1 |     1 |      0 | low      |
| D3  | Failed attribute replacement leaves the old mesh entry cached, whose resources were already queued for transient cleanup and get deleted by freeTransient | packages/renderer/src/cache/GLMeshCache.ts:77                                                                                                  |     1 |     3 |      0 | medium   |
| D4  | subImageR8/subImageRGBA skip the kind check uploadR8/uploadRGBA enforce, so glyph bytes get written into a texture that belongs to an image               | packages/renderer/src/cache/GLTextureCache.ts:167 (subImageR8), :184 (subImageRGBA)                                                            |     3 |     2 |      3 | low      |
| D5  | A font-atlas upload under an id already registered drops that id from the sweep, so its texture outlives the registry entry                               | packages/renderer/src/cache/GLTextureCache.ts:68 (upload)                                                                                      |     4 |     1 |      1 | low      |
| D6  | Disposing a mesh cache retains resource records for live meshes                                                                                           | packages/renderer/src/cache/GLMeshCache.ts:155 (dispose)                                                                                       |     7 |     2 |      0 | medium   |
| D7  | Abandoning an image cache retains texture records for live image sources                                                                                  | packages/renderer/src/cache/GLImageCache.ts:151 (abandon)                                                                                      |     7 |     1 |      0 | low      |
| D8  | Updating a registered HTML image in place leaves its old pixels on screen                                                                                 | packages/renderer/src/cache/GLTextureCache.ts:111 (rewrites)                                                                                   |     7 |     1 |      0 | medium   |
| D9  | Aligning a screen-width glyph stroke moves its absolute trim endpoints                                                                                    | packages/renderer/src/cache/outlineStrokeMeshCache.ts:85 (outlineStrokeMesh)                                                                   |     7 |     2 |      0 | medium   |
| D10 | Aligning a screen-width glyph stroke rescales its world-space vertex widths                                                                               | packages/renderer/src/cache/outlineStrokeMeshCache.ts:85 (outlineStrokeMesh)                                                                   |     7 |     2 |      0 | medium   |
| D11 | Changing shapers can leave stale glyph outline meshes                                                                                                     | packages/renderer/src/cache/outlineMeshCache.ts:35 (outlineMesh), packages/renderer/src/cache/outlineStrokeMeshCache.ts:65 (outlineStrokeMesh) |     7 |     1 |      0 | low      |
| D12 | The ramp cache conflates distinct stops provided by getters                                                                                               | packages/renderer/src/cache/GradientRampAtlas.ts:69 (rampKey)                                                                                  |     7 |     1 |      0 | low      |
| D13 | Repeating a mesh within one frame promotes it to a persistent upload                                                                                      | packages/renderer/src/cache/GLMeshCache.ts:107 (uploadRecurring)                                                                               |     8 |     1 |      0 | low      |
| D14 | Dropped image caches leave weak-reference entries in the global registry                                                                                  | packages/renderer/src/cache/GLImageCache.ts:101 (GLImageCache constructor)                                                                     |     8 |     1 |      0 | low      |
| D15 | Gradient ramp filtering lets transparent stops contribute color to a fade                                                                                 | packages/renderer/src/cache/GradientRampAtlas.ts:51 (buildGradientRamp)                                                                        |     8 |     1 |      0 | low      |
| D16 | A failed first gradient texture allocation prevents subsequent uploads                                                                                    | packages/renderer/src/cache/GradientRampAtlas.ts:194 (resize)                                                                                  |     8 |     1 |      0 | low      |
| D17 | A marker caches a failed tile paint resolution and never retries it                                                                                       | packages/renderer/src/cache/markerCommandCache.ts:136 (cachedMarkerHeads)                                                                      |     8 |     1 |      0 | low      |
| D18 | Switching stroke alignment reuses marker placements computed from the old flattening                                                                      | packages/renderer/src/cache/markerCommandCache.ts:109 (cachedMarkerHeads)                                                                      |     9 |     4 |      0 | medium   |
| D19 | A failed mesh upload leaves previously allocated buffers behind                                                                                           | packages/renderer/src/cache/GLMeshCache.ts:192 (upload)                                                                                        |     9 |     4 |      0 | low      |
| D20 | A marker can keep its old shape across zoom changes within one width bucket                                                                               | packages/renderer/src/cache/markerCommandCache.ts:106 (cachedMarkerHeads)                                                                      |     9 |     2 |      0 | low      |
| D21 | Registered images from an iframe stay on their first uploaded source URL after the source changes                                                         | packages/renderer/src/cache/GLTextureCache.ts:242 (shownPixels)                                                                                |     9 |     1 |      0 | low      |
| D22 | A narrow hard-stop band can vanish entirely from the gradient ramp                                                                                        | packages/renderer/src/cache/GradientRampAtlas.ts:51 (buildGradientRamp)                                                                        |    10 |     8 |      0 | medium   |
| D23 | Reloading a registered image at the same URL leaves its old pixels on the GPU                                                                             | packages/renderer/src/cache/GLTextureCache.ts:121 (rewrites)                                                                                   |    11 |     5 |      0 | medium   |
| D24 | Texture rewrite prediction disagrees with what upload does for glyph-page IDs                                                                             | packages/renderer/src/cache/GLTextureCache.ts:117 (replaces)                                                                                   |    13 |     3 |      0 | low      |
| D25 | Releasing a drawn source clears its draw history only when the image cache owns a texture for it                                                          | packages/renderer/src/cache/GLImageCache.ts:146 (release)                                                                                      |    13 |     1 |      0 | low      |
| D26 | A static font atlas and a dynamic glyph page can take each other's texture                                                                                | packages/renderer/src/cache/GLTextureCache.ts:32 (GLTextureCache)                                                                              |    13 |     1 |      0 | low      |
| D27 | An undeclared custom marker can reuse cached geometry built from a different resolved dash                                                                | packages/renderer/src/cache/markerCommandCache.ts:109 (cachedMarkerHeads)                                                                      |    13 |     2 |      0 | medium   |
| D28 | Marker flattening ignores the ribbon metric when deciding whether to double the width                                                                     | packages/renderer/src/cache/markerCommandCache.ts:112 (cachedMarkerHeads)                                                                      |    13 |     1 |      0 | low      |
| D29 | An image cache reused after disposal misses draws that only use registered textures, so its draw history is not seen                                      | packages/renderer/src/cache/GLImageCache.ts:134 (noteDrawn)                                                                                    |    14 |     1 |      0 | low      |
| D30 | The gradient ramp blurs hard stops across several pixels on large shapes                                                                                  | packages/renderer/src/cache/GradientRampAtlas.ts:50 (buildGradientRamp)                                                                        |    14 |     3 |      0 | medium   |
| D31 | A failed image upload marks the source as drawn                                                                                                           | packages/renderer/src/cache/GLImageCache.ts:178 (upload)                                                                                       |    15 |     1 |      0 | low      |
| D32 | A registered image can bind glyph page pixels after an ID collision                                                                                       | packages/renderer/src/cache/GLTextureCache.ts:105 (uploadRegistered)                                                                           |    16 |     1 |      0 | low      |
| D33 | A marker that reads paint can crash on application metadata                                                                                               | packages/renderer/src/cache/markerCommandCache.ts:62 (readsKey)                                                                                |    16 |     1 |      0 | low      |
| D34 | Reusing a disposed image cache can revive its old draw history                                                                                            | packages/renderer/src/cache/GLImageCache.ts:170 (abandon)                                                                                      |    17 |     2 |      0 | low      |
| D35 | A registered image's failed reload is treated as a fresh texture upload                                                                                   | packages/renderer/src/cache/GLTextureCache.ts:127 (rewrites)                                                                                   |    17 |     3 |      0 | medium   |
| D36 | Mipmap generation failure strands a newly allocated image texture                                                                                         | packages/renderer/src/cache/GLImageCache.ts:190 (upload)                                                                                       |    18 |     2 |      0 | low      |
| D37 | Mipmap generation failure strands a newly allocated color glyph page                                                                                      | packages/renderer/src/cache/GLTextureCache.ts:207 (uploadRGBA)                                                                                 |    18 |     2 |      0 | low      |
| D38 | Retained compositing makes visible bitmaps eligible for image-budget eviction                                                                             | packages/renderer/src/cache/GLImageCache.ts:125 (drewInLatestFrame)                                                                            |    19 |     1 |      0 | medium   |
| D39 | A failed row write can leave two gradients sharing the last atlas row                                                                                     | packages/renderer/src/cache/GradientRampAtlas.ts:117 (upload)                                                                                  |    19 |     1 |      0 | low      |
