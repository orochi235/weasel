# geom.warp: saturation

Repeated blind reviews of the area `geom.warp` (18 files, 2482 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report geom.warp` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.1 |
|   2 | codex  |        1 |   1 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.24 |    $0.10 |     0.1 |
|   3 | codex  |        5 |   5 |        9 |   9 |   0 |       33.0 |   24.0 |    88.9% | $0.45 |    $0.10 |     1.3 |
|   4 | codex  |        8 |   4 |       13 |   9 |   4 |       20.6 |    7.6 |    40.8% | $0.46 |    $0.10 |     1.3 |
|   5 | codex  |        5 |   4 |       17 |  13 |   3 |       39.5 |   22.5 |    53.0% | $0.40 |    $0.10 |     1.7 |
|   6 | codex  |        7 |   4 |       21 |  15 |   5 |       39.8 |   18.8 |    45.6% | $0.36 |    $0.10 |     1.6 |
|   7 | codex  |        8 |   1 |       22 |  12 |   7 |       30.8 |    8.8 |    27.2% | $0.41 |    $0.11 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       12 |       20.2 |    8.2 |    27.2% |       – |
| all sources | Chao2     |         7 |       22 |        7.0 |    8.8 |    27.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                            | where                                                         | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | Adaptive warp sampling can miss a localized bend between samples, returning a fit that deviates by many times the requested tolerance                                                                             | packages/geom/src/warp/warpPath.ts:89                         |     1 |     1 | medium   |
| D2  | A non-finite cloth dimension (NaN or Infinity) yields an empty grid with NaN rows or an unbounded point-generation loop                                                                                           | packages/geom/src/warp/mesh.ts:29 (meshGridOver)              |     1 |     1 | medium   |
| D3  | Pin-map inversion's finite-difference step scales with the largest coordinate, so a large x offset inflates the y derivative and inversion fails to converge within the iteration cap                             | packages/geom/src/warp/pinWarp.ts:145                         |     1 |     1 | medium   |
| D4  | Pin warp meshes the original path without expanding corner specs, so the mesh covers space outside a visibly rounded corner and a pin there can be treated as interior instead of snapping to the visible outline | packages/geom/src/warp/pinWarpMesh.ts (ringsOf)               |     2 |     1 | medium   |
| D5  | Nearby interior pins miss their targets                                                                                                                                                                           | packages/geom/src/warp/pinWarpMesh.ts:116 (placePin)          |     3 |     2 | medium   |
| D6  | Large self-crossing even-odd fills can disappear from the pin mesh                                                                                                                                                | packages/geom/src/warp/pinWarpMesh.ts:53 (ringsOf)            |     3 |     2 | medium   |
| D7  | A closed cubic loop with one anchor disappears under an identity warp                                                                                                                                             | packages/geom/src/warp/warpPath.ts:49 (warpSubpath)           |     3 |     2 | medium   |
| D8  | Inspecting a pin solve exposes the live cached rig to mutation                                                                                                                                                    | packages/geom/src/warp/pinWarp.ts:107 (pinWarpSolve)          |     3 |     2 | medium   |
| D9  | The pin map jumps between independently moving pieces outside the fill                                                                                                                                            | packages/geom/src/warp/meshMap.ts:90 (meshLocator)            |     3 |     5 | medium   |
| D10 | The untangler stores gradient changes from different objectives as curvature                                                                                                                                      | packages/geom/src/warp/arap.ts:194 (createArapSolver)         |     4 |     1 | medium   |
| D11 | The bare warp entry requires earcut even for quad maps                                                                                                                                                            | packages/geom/src/warp/index.ts:11 (module exports)           |     4 |     2 | medium   |
| D12 | The off-mesh extension uses an interior barycentric clamp in place of the closest boundary point                                                                                                                  | packages/geom/src/warp/cloughTocher.ts:161 (cloughTocherMap)  |     4 |     1 | low      |
| D13 | An isolated anchor loses its corner data under an identity warp                                                                                                                                                   | packages/geom/src/warp/warpPath.ts:50 (warpSubpath)           |     4 |     1 | low      |
| D14 | Pins placed on a straight outline can miss their drag targets                                                                                                                                                     | packages/geom/src/warp/pinWarpMesh.ts:134 (placePin)          |     5 |     3 | medium   |
| D15 | Warp fits the bare anchors and applies corner rounding to the result in output units, instead of warping the rounded outline                                                                                      | packages/geom/src/warp/warpPath.ts:40 (warpPath)              |     5 |     3 | medium   |
| D16 | A projective pole on the source path reaches the refitter as nonfinite coordinates                                                                                                                                | packages/geom/src/warp/pathWarp.ts:98 (pathWarpMap)           |     5 |     1 | medium   |
| D17 | A factored ARAP solver mixes old and new rest coordinates when the caller reuses the input buffer                                                                                                                 | packages/geom/src/warp/arap.ts:157 (createArapSolver)         |     5 |     1 | low      |
| D18 | Duplicate pin indices give unpinned islands a different motion from the pinned island                                                                                                                             | packages/geom/src/warp/arap.ts:150 (createArapSolver)         |     6 |     1 | low      |
| D19 | Smooth interpolation can fold a strip whose mesh triangles all retain their winding                                                                                                                               | packages/geom/src/warp/cloughTocher.ts:38 (vertexDerivatives) |     6 |     2 | medium   |
| D20 | Inverse lookup stalls even when a flattened warp has an exact preimage                                                                                                                                            | packages/geom/src/warp/pinWarp.ts:160 (unwarpPoint)           |     6 |     2 | low      |
| D21 | The injectivity check misses a connected mesh that overlaps itself                                                                                                                                                | packages/geom/src/warp/injective.ts:200 (turnedOver)          |     6 |     1 | low      |
| D22 | The rig keeps using the old default open-fill rule                                                                                                                                                                | packages/geom/src/warp/pinWarp.ts:39 (ensureRig)              |     7 |     1 | medium   |
