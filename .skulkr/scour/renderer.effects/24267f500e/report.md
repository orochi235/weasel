# renderer.effects: saturation

Repeated blind reviews of the area `renderer.effects` (8 files, 750 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.36. `skulkr ledger report renderer.effects` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        6 |   6 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.33 |    $0.06 |     2.0 |
|   3 | codex  |        5 |   2 |        8 |   5 |   3 |       10.8 |    2.8 |    28.4% | $0.32 |    $0.08 |     2.0 |
|   4 | codex  |        8 |   3 |       11 |   6 |   2 |       17.8 |    6.8 |    25.8% | $0.29 |    $0.09 |     2.0 |
|   5 | codex  |        4 |   1 |       12 |   7 |   2 |       21.8 |    9.8 |    26.6% | $0.31 |    $0.11 |     1.9 |
|   6 | codex  |        4 |   0 |       12 |   5 |   4 |       14.6 |    2.6 |    14.0% | $0.31 |    $0.13 |     1.8 |
|   7 | codex  |        4 |   4 |       16 |   9 |   4 |       24.7 |    8.7 |    25.3% | $0.47 |    $0.13 |     2.1 |
|   8 | codex  |        3 |   2 |       18 |  10 |   5 |       26.8 |    8.8 |    25.7% | $0.43 |    $0.14 |     2.0 |
|   9 | codex  |        2 |   1 |       19 |  11 |   4 |       32.4 |   13.4 |    28.0% | $0.37 |    $0.15 |     1.5 |
|  10 | codex  |        2 |   1 |       20 |  12 |   4 |       36.2 |   16.2 |    29.4% | $0.27 |    $0.16 |     1.1 |
|  11 | codex  |        3 |   0 |       20 |  10 |   6 |       27.6 |    7.6 |    21.8% | $0.31 |    $0.17 |     1.8 |
|  12 | codex  |        2 |   2 |       22 |  12 |   6 |       33.0 |   11.0 |    25.6% | $0.54 |    $0.18 |     2.8 |
|  13 | codex  |        3 |   1 |       23 |  11 |   8 |       30.0 |    7.0 |    21.3% | $0.65 |    $0.20 |     3.4 |
|  14 | codex  |        3 |   2 |       25 |  13 |   7 |       36.2 |   11.2 |    24.5% | $0.44 |    $0.20 |     2.3 |
|  15 | codex  |        2 |   1 |       26 |  13 |   8 |       35.9 |    9.9 |    23.4% | $0.52 |    $0.21 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        7 |        9.0 |    2.0 |    26.7% |       – |
| all sources | Chao2     |        16 |       26 |       15.0 |    9.9 |    23.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                               | where                                                                  | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Zero feather gives vignette an undefined falloff                                                                                                     | packages/renderer/src/effects/builtins.ts:49 (vignette)                |     2 |     5 | medium   |
| D2  | Isolated color matrices with an alpha bias paint the scratch buffer's padding                                                                        | packages/renderer/src/effects/effectPrelude.ts:62 (COMPOSITE_FRAG_SRC) |     2 |     2 | medium   |
| D3  | Aligned pixel-width glyph strokes measure authored lengths in the stretched frame                                                                    | packages/renderer/src/glyphOutlineMesh.ts:62 (outlineGroupStrokeMesh)  |     2 |     5 | medium   |
| D4  | Releasing a bitmap hold leaves textures uploaded during the hold alive                                                                               | packages/renderer/src/images/bitmapHolds.ts:39 (holdImageBitmaps)      |     2 |     4 | medium   |
| D5  | A long-running bitmap hold retains evictions from unrelated scenes                                                                                   | packages/renderer/src/images/bitmapHolds.ts:14 (closeDropped)          |     2 |     1 | medium   |
| D6  | Dropping one cache name closes a bitmap still stored under another                                                                                   | packages/renderer/src/images/bitmapHolds.ts:12 (closeDropped)          |     2 |     2 | medium   |
| D7  | A missing per-anchor width can crash outlined text rendering.                                                                                        | packages/renderer/src/glyphOutlineMesh.ts:84 (emLengths)               |     3 |     2 | medium   |
| D8  | Merging glyph stroke meshes drops per-anchor stroke colors.                                                                                          | packages/renderer/src/glyphOutlineMesh.ts:146 (mergeGlyphMeshes)       |     3 |     1 | low      |
| D9  | Named blend factors expose writable global renderer state.                                                                                           | packages/renderer/src/effects/compositeOp.ts:49 (blendFactorsOf)       |     4 |     1 | medium   |
| D10 | Effect target pool entries never age during ID-only rendering.                                                                                       | packages/renderer/src/effects/EffectTargets.ts:59 (reclaim)            |     4 |     2 | medium   |
| D11 | Pixel dash lengths vary with the font size of outlined text.                                                                                         | packages/renderer/src/glyphOutlineMesh.ts:62 (outlineGroupStrokeMesh)  |     4 |     1 | low      |
| D12 | Merging a rebased glyph mesh drops its em-space origin.                                                                                              | packages/renderer/src/glyphOutlineMesh.ts:137 (mergeGlyphMeshes)       |     5 |     1 | low      |
| D13 | Zero-feather vignettes still have a visible falloff on large buffers                                                                                 | packages/renderer/src/effects/builtins.ts:121 (vignette)               |     7 |     5 | low      |
| D14 | A canceled load can close a bitmap a live alias is about to install                                                                                  | packages/renderer/src/images/bitmapHolds.ts:46 (closeUnlessOwned)      |     7 |     1 | medium   |
| D15 | A copy effect makes a group's alpha bias stop revealing transparent image texels                                                                     | packages/renderer/src/effects/effectPrelude.ts:64 (COMPOSITE_FRAG_SRC) |     7 |     3 | medium   |
| D16 | An ordinary custom shader handle typechecks as an effect and can flip its input                                                                      | packages/renderer/src/effects/types.ts:17 (Effect.program)             |     7 |     2 | low      |
| D17 | An effect pass that omits a uniform inherits the value another pass set for it                                                                       | packages/renderer/src/effects/types.ts:18 (Effect.uniforms)            |     8 |     1 | medium   |
| D18 | Retiring a runtime bitmap leaves its pixels in baked scene tiles                                                                                     | packages/renderer/src/images/bitmapNames.ts:56 (retireBitmapName)      |     8 |     1 | medium   |
| D19 | Per-anchor colors change where an aligned glyph stroke is clipped                                                                                    | packages/renderer/src/glyphOutlineMesh.ts:70 (outlineGroupStrokeMesh)  |     9 |     1 | medium   |
| D20 | When a bitmap is garbage-collected and its name forgotten, retained surfaces that drew it are still treated as valid                                 | packages/renderer/src/images/bitmapNames.ts:16 (forget)                |    10 |     2 | medium   |
| D21 | Released effect targets for distinct sizes can exhaust GPU memory in one frame                                                                       | packages/renderer/src/effects/EffectTargets.ts:54 (acquire)            |    12 |     2 | medium   |
| D22 | An effect program can typecheck as a bounded shader command and paint the whole viewport                                                             | packages/renderer/src/effects/types.ts:9 (EffectProgramHandle)         |    12 |     2 | low      |
| D23 | Text strokes accept marker heads that glyph rendering silently discards                                                                              | packages/renderer/src/glyphOutlineMesh.ts:68 (outlineGroupStrokeMesh)  |    13 |     1 | low      |
| D24 | Effect reach cannot describe a local pass that paints transparent pixels                                                                             | packages/renderer/src/effects/types.ts:29 (Effect.reach)               |    14 |     1 | medium   |
| D25 | A zero-strength vignette cuts off pixels a later blur needs                                                                                          | packages/renderer/src/effects/builtins.ts:118 (vignette)               |    14 |     1 | medium   |
| D26 | The WGSL README's whole-module rule fails for effects: a WGSL module written as the README says does not work when registered through registerEffect | packages/renderer/src/effects/types.ts:77 (registerEffect)             |    15 |     1 | low      |
