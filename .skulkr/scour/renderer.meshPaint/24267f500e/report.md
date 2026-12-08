# renderer.meshPaint: saturation

Repeated blind reviews of the area `renderer.meshPaint` (6 files, 912 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (13.3%). The next defect should cost about $0.14. `skulkr scour report renderer.meshPaint` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |   9 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.28 |    $0.03 |     2.2 |
|   3 | codex  |       12 |   5 |       15 |   8 |   6 |       18.6 |    3.6 |    19.9% | $0.29 |    $0.04 |     1.8 |
|   4 | codex  |        9 |   2 |       17 |   9 |   1 |       30.5 |   13.5 |    26.2% | $0.32 |    $0.05 |     2.2 |
|   5 | codex  |       11 |   2 |       19 |   7 |   4 |       23.9 |    4.9 |    12.7% | $0.29 |    $0.06 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       19 |       24.1 |    5.1 |    13.3% |       – |
| all sources | Chao2     |         6 |       19 |        5.0 |    5.1 |    13.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                       | where                                                              | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | Translating a mesh paint far from the origin can merge distinct editor handles, so moving one can move or collapse unrelated patch geometry. | packages/renderer/src/meshPaint/handles.ts:48                      |     1 |     4 | medium   |
| D2  | Converting an empty gradient to a mesh makes it opaque.                                                                                      | packages/renderer/src/meshPaint/meshPaint.ts:136 (meshFromStops)   |     2 |     4 | medium   |
| D3  | Mesh conversion changes the color of gradients with transparent stops.                                                                       | packages/renderer/src/meshPaint/meshPaint.ts:148 (meshFromStops)   |     2 |     3 | medium   |
| D4  | Tiny mesh dimensions stretch the baked image and its coverage.                                                                               | packages/renderer/src/meshPaint/meshShader.ts:41 (MESH_FRAG_SRC)   |     2 |     4 | medium   |
| D5  | Mesh paint ignores its group's color matrix.                                                                                                 | packages/renderer/src/meshPaint/meshShader.ts:49 (MESH_FRAG_SRC)   |     2 |     3 | medium   |
| D6  | Explicit subdivision counts can produce invalid patch bounds or cause the calculation to hang.                                               | packages/renderer/src/meshPaint/surface.ts:164 (patchBounds)       |     2 |     4 | low      |
| D7  | Reordering adjacent patches changes the extracted ramp at a hard edge.                                                                       | packages/renderer/src/meshPaint/meshPaint.ts:176 (meshStops)       |     2 |     2 | medium   |
| D8  | Dragging a coincident seam control can tear a shared edge.                                                                                   | packages/renderer/src/meshPaint/handles.ts:69 (meshHandles)        |     2 |     3 | medium   |
| D9  | A patch with nonfinite coordinates can blank valid neighboring patches.                                                                      | packages/renderer/src/meshPaint/surface.ts:47 (isValidPatch)       |     2 |     3 | medium   |
| D10 | SVG round trips turn screen-fixed meshes into world-fixed meshes.                                                                            | packages/renderer/src/meshPaint/meshPaint.ts:316 (meshGradientXml) |     2 |     1 | medium   |
| D11 | Clamping stop positions changes the colors across the visible gradient.                                                                      | packages/renderer/src/meshPaint/meshPaint.ts:138 (meshFromStops)   |     3 |     1 | low      |
| D12 | A hard stop at the right endpoint loses its final color during mesh conversion.                                                              | packages/renderer/src/meshPaint/meshPaint.ts:148 (meshFromStops)   |     3 |     2 | low      |
| D13 | Editing an existing mesh paint can reuse stale baked pixels.                                                                                 | packages/renderer/src/meshPaint/meshPaint.ts:234 (ensureBake)      |     3 |     2 | medium   |
| D14 | SVG export can flatten a visible mesh to zero width.                                                                                         | packages/renderer/src/meshPaint/meshPaint.ts:320 (meshGradientXml) |     3 |     1 | low      |
| D15 | A caller-supplied ID containing a quote or ampersand can make the mesh XML malformed.                                                        | packages/renderer/src/meshPaint/meshPaint.ts:326 (meshGradientXml) |     3 |     2 | low      |
| D16 | Reusing a corner handle across moves shifts its controls too far.                                                                            | packages/renderer/src/meshPaint/handles.ts:95 (moveMeshHandle)     |     4 |     1 | low      |
| D17 | Binding after resource release creates a cache that cannot be released.                                                                      | packages/renderer/src/meshPaint/meshPaint.ts:211 (cacheFor)        |     4 |     1 | low      |
| D18 | Rendering a mesh with missing point or patch data throws.                                                                                    | packages/renderer/src/meshPaint/meshPaint.ts:249 (bindMesh)        |     5 |     1 | medium   |
| D19 | A singular paint transform can trigger texture baking and eviction even though the draw is skipped.                                          | packages/renderer/src/meshPaint/meshPaint.ts:251 (bindMesh)        |     5 |     1 | low      |
