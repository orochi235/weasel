# renderer.paints: saturation

Repeated blind reviews of the area `renderer.paints` (10 files, 997 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.19. `skulkr scour report renderer.paints` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.25 |        – |     0.1 |
|   2 | codex  |        7 |   7 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.45 |    $0.10 |     1.5 |
|   3 | codex  |        6 |   0 |        7 |   1 |   6 |        7.1 |    0.1 |     1.1% | $0.45 |    $0.16 |     1.2 |
|   4 | codex  |        5 |   0 |        7 |   1 |   1 |        7.0 |    0.0 |     3.3% | $0.37 |    $0.22 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        7 |        7.0 |    0.0 |     3.7% |       – |
| claude      | Chao2     |        16 |       19 |       26.8 |    7.8 |    28.9% |       – |
| all sources | Chao2     |        21 |       26 |        4.0 |    8.2 |    20.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                          | where                                                                                              | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A 'bounds' paint of a lazily loaded kind passes through unconverted until the kind loads, and memoized commands keep the unconverted paint      | packages/renderer/src/paintToLocalUnits.ts:24 (paintToLocalUnits), :58 (paintToBoundsUnits)        |     1 |     1 | medium   |
| D2  | _resetPaintDrawKindsForTests leaves the programs of registered kinds in the program registry                                                    | packages/renderer/src/paintKinds.ts:371 (_resetPaintDrawKindsForTests)                             |     – |     0 | low      |
| D3  | A displaced loader's failed load rejects warmPaintKinds even though the live loader would load the kind                                         | packages/renderer/src/paintKinds.ts:303 (startLoad)                                                |     – |     0 | low      |
| D4  | shaderBox bounds a custom shader from its GLSL alone, so a WGSL program with its own vertex stage is under-bounded on WebGPU                    | packages/renderer/src/paintedBounds.ts:61 (shaderBox)                                              |     – |     0 | medium   |
| D5  | A paint-kind loader that throws synchronously escapes getPaintDrawKind on every lookup                                                          | packages/renderer/src/paintKinds.ts:316 (startLoad)                                                |     – |     0 | low      |
| D6  | A second paint-kind loader declared after the first loader's kind has loaded is never called, contrary to its doc                               | packages/renderer/src/paintKinds.ts:248 (registerPaintDrawKindLoader doc), :220 (getPaintDrawKind) |     – |     0 | low      |
| D7  | warmPaintKinds resolves without the kind registered when its loader is disposed while the load is in flight                                     | packages/renderer/src/paintKinds.ts:300 (startLoad)                                                |     – |     0 | low      |
| D8  | An empty group running an unbounded effect is bounded as empty, so culling drops it                                                             | packages/renderer/src/paintedBounds.ts:63 (grown), via commandBox :35                              |     – |     0 | low      |
| D9  | getPaintDrawKind never starts a loader whose `has` answers for its own registry when the kind's draw half is registered elsewhere               | packages/renderer/src/paintKinds.ts:250 (getPaintDrawKind)                                         |     – |     0 | low      |
| D10 | A 'bounds' conic gradient keeps its angle unchanged when mapped onto a non-square box, so its sweep is skewed                                   | packages/renderer/src/paintToLocalUnits.ts:47 (paintToLocalUnits), :79 (paintToBoundsUnits)        |     – |     0 | low      |
| D11 | A paint-kind loader whose load fails while another loader displaces it is never retried after it becomes the live loader again                  | packages/renderer/src/paintKinds.ts:296 (startLoad)                                                |     – |     0 | low      |
| D12 | getPaintDrawKind starts a loader's load even when that loader's own `has` reports the kind is not needed                                        | packages/renderer/src/paintKinds.ts:228 (getPaintDrawKind)                                         |     – |     0 | low      |
| D13 | _resetPaintDrawKindsForTests leaves the programs of registered kinds in the program registry                                                    | packages/renderer/src/paintKinds.ts:371 (_resetPaintDrawKindsForTests)                             |     – |     0 | low      |
| D14 | A displaced loader's failed load rejects warmPaintKinds even though the live loader would load the kind                                         | packages/renderer/src/paintKinds.ts:303 (startLoad)                                                |     – |     0 | low      |
| D15 | A paint-kind loader that throws synchronously escapes getPaintDrawKind on every lookup                                                          | packages/renderer/src/paintKinds.ts:316 (startLoad)                                                |     – |     0 | low      |
| D16 | A second paint-kind loader declared after the first loader's kind has loaded is never called, contrary to its doc                               | packages/renderer/src/paintKinds.ts:248 (registerPaintDrawKindLoader doc), :220 (getPaintDrawKind) |     – |     0 | low      |
| D17 | warmPaintKinds resolves without the kind registered when its loader is disposed while the load is in flight                                     | packages/renderer/src/paintKinds.ts:300 (startLoad)                                                |     – |     0 | low      |
| D18 | getPaintDrawKind never starts a loader whose `has` answers for its own registry when the kind's draw half is registered elsewhere               | packages/renderer/src/paintKinds.ts:250 (getPaintDrawKind)                                         |     – |     0 | low      |
| D19 | A paint-kind loader whose load fails while another loader displaces it is never retried after it becomes the live loader again                  | packages/renderer/src/paintKinds.ts:296 (startLoad)                                                |     – |     0 | low      |
| D20 | getPaintDrawKind starts a loader's load even when that loader's own `has` reports the kind is not needed                                        | packages/renderer/src/paintKinds.ts:228 (getPaintDrawKind)                                         |     – |     0 | low      |
| D21 | Overriding a paint-kind loader that has already failed leaves its rejection cached, so it is not retried once it is restored as the live loader | packages/renderer/src/paintKinds.ts:178 (registerPaintDrawKindLoader)                              |     2 |     3 | medium   |
| D22 | Warming an unknown paint kind can leave an earlier kind's load rejection unhandled                                                              | packages/renderer/src/paintKinds.ts:262 (warmPaintKinds)                                           |     2 |     3 | medium   |
| D23 | Retained WGSL shaders can restart fragment coordinates at each tile                                                                             | packages/renderer/src/paintedBounds.ts:98 (wgslRawFragPosition)                                    |     2 |     3 | medium   |
| D24 | A mention of the origin can incorrectly make a raw GLSL shader eligible for cropped rendering                                                   | packages/renderer/src/paintedBounds.ts:93 (glslRawFragPosition)                                    |     2 |     3 | medium   |
| D25 | A paint kind override discards an independent registration of its original shader                                                               | packages/renderer/src/paintKinds.ts:50 (holdPrograms)                                              |     2 |     2 | medium   |
| D26 | Disposing a loader while it is registering its loaded kind leaves that kind installed                                                           | packages/renderer/src/paintKinds.ts:226 (land)                                                     |     2 |     1 | medium   |
| D27 | The tile factory's documented failure conditions omit sizes that round to zero                                                                  | packages/renderer/src/patterns/index.ts:28 (createTilePattern)                                     |     2 |     3 | low      |
