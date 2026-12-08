# renderer.effects: saturation

Repeated blind reviews of the area `renderer.effects` (10 files, 750 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.33. `skulkr scour report renderer.effects` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       12 |       14.7 |    2.7 |    14.6% |       – |
| all sources | Chao2     |         7 |       12 |        6.0 |    2.7 |    14.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                            | where                                                                  | first | codex | severity |
|-----|-----------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Zero feather gives vignette an undefined falloff                                  | packages/renderer/src/effects/builtins.ts:49 (vignette)                |     2 |     5 | medium   |
| D2  | Isolated color matrices with an alpha bias paint the scratch buffer's padding     | packages/renderer/src/effects/effectPrelude.ts:62 (COMPOSITE_FRAG_SRC) |     2 |     2 | medium   |
| D3  | Aligned pixel-width glyph strokes measure authored lengths in the stretched frame | packages/renderer/src/glyphOutlineMesh.ts:62 (outlineGroupStrokeMesh)  |     2 |     5 | medium   |
| D4  | Releasing a bitmap hold leaves textures uploaded during the hold alive            | packages/renderer/src/images/bitmapHolds.ts:39 (holdImageBitmaps)      |     2 |     4 | medium   |
| D5  | A long-running bitmap hold retains evictions from unrelated scenes                | packages/renderer/src/images/bitmapHolds.ts:14 (closeDropped)          |     2 |     1 | medium   |
| D6  | Dropping one cache name closes a bitmap still stored under another                | packages/renderer/src/images/bitmapHolds.ts:12 (closeDropped)          |     2 |     2 | medium   |
| D7  | A missing per-anchor width can crash outlined text rendering.                     | packages/renderer/src/glyphOutlineMesh.ts:84 (emLengths)               |     3 |     2 | medium   |
| D8  | Merging glyph stroke meshes drops per-anchor stroke colors.                       | packages/renderer/src/glyphOutlineMesh.ts:146 (mergeGlyphMeshes)       |     3 |     1 | low      |
| D9  | Named blend factors expose writable global renderer state.                        | packages/renderer/src/effects/compositeOp.ts:49 (blendFactorsOf)       |     4 |     1 | medium   |
| D10 | Effect target pool entries never age during ID-only rendering.                    | packages/renderer/src/effects/EffectTargets.ts:59 (reclaim)            |     4 |     2 | medium   |
| D11 | Pixel dash lengths vary with the font size of outlined text.                      | packages/renderer/src/glyphOutlineMesh.ts:62 (outlineGroupStrokeMesh)  |     4 |     1 | low      |
| D12 | Merging a rebased glyph mesh drops its em-space origin.                           | packages/renderer/src/glyphOutlineMesh.ts:137 (mergeGlyphMeshes)       |     5 |     1 | low      |
