# renderer.meshPaint: saturation

Repeated blind reviews of the area `renderer.meshPaint` (7 files, 912 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.34. `skulkr scour report renderer.meshPaint` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |   9 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.28 |    $0.03 |     2.2 |
|   3 | codex  |       12 |   5 |       14 |   7 |   6 |       16.7 |    2.7 |    17.1% | $0.29 |    $0.04 |     1.8 |
|   4 | codex  |        9 |   2 |       16 |   8 |   1 |       26.5 |   10.5 |    23.8% | $0.32 |    $0.06 |     2.2 |
|   5 | codex  |       11 |   2 |       18 |   7 |   3 |       24.5 |    6.5 |    14.1% | $0.29 |    $0.07 |     2.2 |
|   6 | codex  |        9 |   8 |       26 |  15 |   3 |       57.3 |   31.3 |    28.3% | $0.38 |    $0.06 |     1.7 |
|   7 | codex  |        7 |   1 |       27 |  10 |   9 |       31.8 |    4.8 |    13.7% | $0.33 |    $0.07 |     1.4 |
|   8 | codex  |        7 |   1 |       28 |  11 |   3 |       45.6 |   17.6 |    16.2% | $0.35 |    $0.08 |     1.5 |
|   9 | codex  |        6 |   0 |       28 |  11 |   3 |       45.9 |   17.9 |    14.9% | $0.32 |    $0.09 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        10 |       28 |        9.0 |   18.2 |    15.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                          | where                                                                                              | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Translating a mesh paint far from the origin can merge distinct editor handles, so moving one can move or collapse unrelated patch geometry.    | packages/renderer/src/meshPaint/handles.ts:48                                                      |     1 |     4 | medium   |
| D2  | Converting an empty gradient to a mesh makes it opaque.                                                                                         | packages/renderer/src/meshPaint/meshPaint.ts:136 (meshFromStops)                                   |     2 |     4 | medium   |
| D3  | Mesh conversion changes the color of gradients with transparent stops.                                                                          | packages/renderer/src/meshPaint/meshPaint.ts:148 (meshFromStops)                                   |     2 |     3 | medium   |
| D4  | Tiny mesh dimensions stretch the baked image and its coverage.                                                                                  | packages/renderer/src/meshPaint/meshShader.ts:41 (MESH_FRAG_SRC)                                   |     2 |     4 | medium   |
| D5  | Mesh paint ignores its group's color matrix.                                                                                                    | packages/renderer/src/meshPaint/meshShader.ts:49 (MESH_FRAG_SRC)                                   |     2 |     3 | medium   |
| D6  | Explicit subdivision counts can produce invalid patch bounds or cause the calculation to hang.                                                  | packages/renderer/src/meshPaint/surface.ts:164 (patchBounds)                                       |     2 |     4 | low      |
| D7  | Reordering adjacent patches changes the extracted ramp at a hard edge.                                                                          | packages/renderer/src/meshPaint/meshPaint.ts:176 (meshStops)                                       |     2 |     2 | medium   |
| D8  | Dragging a coincident seam control can tear a shared edge.                                                                                      | packages/renderer/src/meshPaint/handles.ts:69 (meshHandles)                                        |     2 |     3 | medium   |
| D9  | A patch with nonfinite coordinates can blank valid neighboring patches.                                                                         | packages/renderer/src/meshPaint/surface.ts:47 (isValidPatch)                                       |     2 |     3 | medium   |
| D10 | SVG round trips turn screen-fixed meshes into world-fixed meshes.                                                                               | packages/renderer/src/meshPaint/meshPaint.ts:316 (meshGradientXml)                                 |     2 |     1 | medium   |
| D11 | Clamping stop positions changes the colors across the visible gradient.                                                                         | packages/renderer/src/meshPaint/meshPaint.ts:138 (meshFromStops)                                   |     3 |     1 | low      |
| D12 | A hard stop at the right endpoint loses its final color during mesh conversion.                                                                 | packages/renderer/src/meshPaint/meshPaint.ts:148 (meshFromStops)                                   |     3 |     3 | low      |
| D13 | Editing an existing mesh paint can reuse stale baked pixels.                                                                                    | packages/renderer/src/meshPaint/meshPaint.ts:234 (ensureBake)                                      |     3 |     2 | medium   |
| D14 | SVG export can flatten a visible mesh to zero width.                                                                                            | packages/renderer/src/meshPaint/meshPaint.ts:320 (meshGradientXml)                                 |     3 |     1 | low      |
| D15 | A caller-supplied ID containing a quote or ampersand can make the mesh XML malformed.                                                           | packages/renderer/src/meshPaint/meshPaint.ts:326 (meshGradientXml)                                 |     3 |     2 | low      |
| D16 | Reusing a corner handle across moves shifts its controls too far.                                                                               | packages/renderer/src/meshPaint/handles.ts:95 (moveMeshHandle)                                     |     4 |     1 | low      |
| D17 | Binding after resource release creates a cache that cannot be released.                                                                         | packages/renderer/src/meshPaint/meshPaint.ts:211 (cacheFor)                                        |     4 |     1 | low      |
| D18 | Rendering a mesh with missing point or patch data throws.                                                                                       | packages/renderer/src/meshPaint/meshPaint.ts:249 (bindMesh)                                        |     5 |     1 | medium   |
| D19 | A singular paint transform can trigger texture baking and eviction even though the draw is skipped.                                             | packages/renderer/src/meshPaint/meshPaint.ts:251 (bindMesh)                                        |     5 |     1 | low      |
| D20 | _resetPaintDrawKindsForTests leaves the programs of registered kinds in the program registry                                                    | packages/renderer/src/paintKinds.ts:371 (_resetPaintDrawKindsForTests)                             |     – |     0 | low      |
| D21 | A displaced loader's failed load rejects warmPaintKinds even though the live loader would load the kind                                         | packages/renderer/src/paintKinds.ts:303 (startLoad)                                                |     – |     0 | low      |
| D22 | A paint-kind loader that throws synchronously escapes getPaintDrawKind on every lookup                                                          | packages/renderer/src/paintKinds.ts:316 (startLoad)                                                |     – |     0 | low      |
| D23 | A second paint-kind loader declared after the first loader's kind has loaded is never called, contrary to its doc                               | packages/renderer/src/paintKinds.ts:248 (registerPaintDrawKindLoader doc), :220 (getPaintDrawKind) |     – |     0 | low      |
| D24 | warmPaintKinds resolves without the kind registered when its loader is disposed while the load is in flight                                     | packages/renderer/src/paintKinds.ts:300 (startLoad)                                                |     – |     0 | low      |
| D25 | getPaintDrawKind never starts a loader whose `has` answers for its own registry when the kind's draw half is registered elsewhere               | packages/renderer/src/paintKinds.ts:250 (getPaintDrawKind)                                         |     – |     0 | low      |
| D26 | A paint-kind loader whose load fails while another loader displaces it is never retried after it becomes the live loader again                  | packages/renderer/src/paintKinds.ts:296 (startLoad)                                                |     – |     0 | low      |
| D27 | getPaintDrawKind starts a loader's load even when that loader's own `has` reports the kind is not needed                                        | packages/renderer/src/paintKinds.ts:228 (getPaintDrawKind)                                         |     – |     0 | low      |
| D28 | Edge handles weld controls that belong to different curves                                                                                      | packages/renderer/src/meshPaint/handles.ts:97 (meshHandles)                                        |     6 |     4 | medium   |
| D29 | Dragging a tolerance-welded corner can pull apart its seam controls                                                                             | packages/renderer/src/meshPaint/handles.ts:146 (moveMeshHandle)                                    |     6 |     1 | low      |
| D30 | Moving a retained corner handle can throw after a patch is removed                                                                              | packages/renderer/src/meshPaint/handles.ts:145 (moveMeshHandle)                                    |     6 |     4 | medium   |
| D31 | Meshes converted from gradients ignore the requested interpolation space                                                                        | packages/renderer/src/meshPaint/meshPaint.ts:170 (meshFromStops)                                   |     6 |     4 | medium   |
| D32 | Mesh-to-stop conversion reverses a hard break on backward patch edges                                                                           | packages/renderer/src/meshPaint/meshPaint.ts:197 (meshStops)                                       |     6 |     4 | medium   |
| D33 | A group color matrix gives the gaps between mesh patches a fill                                                                                 | packages/renderer/src/meshPaint/meshShader.ts:56 (MESH_FRAG_SRC)                                   |     6 |     4 | medium   |
| D34 | A patch assembled before its controls are present passes the evaluation API's type check                                                        | packages/renderer/src/meshPaint/surface.ts:30 (MeshPatch)                                          |     6 |     1 | low      |
| D35 | A paint kind with only one units converter typechecks but fails during registration                                                             | packages/renderer/src/paintKindTypes.ts:100 (PaintDrawKind)                                        |     6 |     4 | low      |
| D36 | The mesh type guard narrows a checked Paint to never                                                                                            | packages/renderer/src/meshPaint/meshPaint.ts:51 (isMeshGradientPaint)                              |     7 |     1 | medium   |
| D37 | Coincident tensor interior controls are welded into one draggable handle, so they cannot be moved independently                                 | packages/renderer/src/meshPaint/handles.ts:97 (meshHandles)                                        |     8 |     1 | medium   |
| D38 | _resetPaintDrawKindsForTests leaves the programs of registered kinds in the program registry                                                    | packages/renderer/src/paintKinds.ts:371 (_resetPaintDrawKindsForTests)                             |     – |     0 | low      |
| D39 | A displaced loader's failed load rejects warmPaintKinds even though the live loader would load the kind                                         | packages/renderer/src/paintKinds.ts:303 (startLoad)                                                |     – |     0 | low      |
| D40 | A paint-kind loader that throws synchronously escapes getPaintDrawKind on every lookup                                                          | packages/renderer/src/paintKinds.ts:316 (startLoad)                                                |     – |     0 | low      |
| D41 | A second paint-kind loader declared after the first loader's kind has loaded is never called, contrary to its doc                               | packages/renderer/src/paintKinds.ts:248 (registerPaintDrawKindLoader doc), :220 (getPaintDrawKind) |     – |     0 | low      |
| D42 | warmPaintKinds resolves without the kind registered when its loader is disposed while the load is in flight                                     | packages/renderer/src/paintKinds.ts:300 (startLoad)                                                |     – |     0 | low      |
| D43 | getPaintDrawKind never starts a loader whose `has` answers for its own registry when the kind's draw half is registered elsewhere               | packages/renderer/src/paintKinds.ts:250 (getPaintDrawKind)                                         |     – |     0 | low      |
| D44 | A paint-kind loader whose load fails while another loader displaces it is never retried after it becomes the live loader again                  | packages/renderer/src/paintKinds.ts:296 (startLoad)                                                |     – |     0 | low      |
| D45 | getPaintDrawKind starts a loader's load even when that loader's own `has` reports the kind is not needed                                        | packages/renderer/src/paintKinds.ts:228 (getPaintDrawKind)                                         |     – |     0 | low      |
| D46 | Overriding a paint-kind loader that has already failed leaves its rejection cached, so it is not retried once it is restored as the live loader | packages/renderer/src/paintKinds.ts:178 (registerPaintDrawKindLoader)                              |     – |     0 | medium   |
| D47 | Warming an unknown paint kind can leave an earlier kind's load rejection unhandled                                                              | packages/renderer/src/paintKinds.ts:262 (warmPaintKinds)                                           |     – |     0 | medium   |
| D48 | A paint kind override discards an independent registration of its original shader                                                               | packages/renderer/src/paintKinds.ts:50 (holdPrograms)                                              |     – |     0 | medium   |
| D49 | Disposing a loader while it is registering its loaded kind leaves that kind installed                                                           | packages/renderer/src/paintKinds.ts:226 (land)                                                     |     – |     0 | medium   |
| D50 | Disposing one registration of a paint kind drops shader ownership for a second registration of the same entry                                   | packages/renderer/src/paintKinds.ts:91 (registerPaintDrawKind)                                     |     – |     0 | medium   |
| D51 | Warming a replaced paint-kind loader still waits on the displaced loader's request                                                              | packages/renderer/src/paintKinds.ts:205 (startLoad)                                                |     – |     0 | medium   |
| D52 | Paint kind registration types admit a conversion pair that registration rejects at runtime                                                      | packages/renderer/src/paintKinds.ts:77 (registerPaintDrawKind)                                     |     – |     0 | low      |
| D53 | A displaced paint kind blocks sharing the live override's shader                                                                                | packages/renderer/src/paintKinds.ts:39 (holdPrograms)                                              |     – |     0 | medium   |
| D54 | Disposing a paint override can restore the kind with the wrong shader                                                                           | packages/renderer/src/paintKinds.ts:93 (registerPaintDrawKind)                                     |     – |     0 | medium   |
| D55 | A warm-up drops a valid fallback result when an overlapping registration disappears                                                             | packages/renderer/src/paintKinds.ts:222 (land)                                                     |     – |     0 | low      |
| D56 | Warming multiple paint kinds can throw synchronously when one kind's loader changes the registry during the warm-up                             | packages/renderer/src/paintKinds.ts:194 (startLoad)                                                |     – |     0 | low      |
| D57 | A warm-up can resolve without the live loader's kind when a synchronous registration callback replaces its loader while the load is landing     | packages/renderer/src/paintKinds.ts:223 (land)                                                     |     – |     0 | medium   |
