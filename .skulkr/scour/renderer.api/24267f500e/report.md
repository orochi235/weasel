# renderer.api: saturation

Repeated blind reviews of the area `renderer.api` (3 files, 921 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.28, or 40 occasions have run.
Stopped: D20 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report renderer.api` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   7 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.44 |    $0.08 |     1.9 |
|   3 | codex  |        5 |   2 |        9 |   7 |   2 |       17.2 |    8.2 |    49.5% | $0.32 |    $0.10 |     1.2 |
|   4 | codex  |        8 |   4 |       13 |   8 |   3 |       21.0 |    8.0 |    32.0% | $0.38 |    $0.10 |     1.3 |
|   5 | codex  |        6 |   0 |       13 |   7 |   2 |       22.8 |    9.8 |    24.5% | $0.36 |    $0.13 |     1.6 |
|   6 | codex  |       11 |   4 |       17 |  10 |   1 |       35.8 |   18.8 |    27.5% | $0.48 |    $0.12 |     2.3 |
|   7 | codex  |        4 |   4 |       21 |  14 |   1 |       60.0 |   39.0 |    35.1% | $0.43 |    $0.12 |     1.8 |
|   8 | codex  |        3 |   2 |       23 |  15 |   2 |       72.2 |   49.2 |    34.4% | $0.48 |    $0.13 |     2.3 |
|   9 | codex  |        5 |   2 |       25 |  16 |   2 |       81.9 |   56.9 |    33.7% | $0.35 |    $0.13 |     1.2 |
|  10 | codex  |        4 |   1 |       26 |  16 |   2 |       83.6 |   57.6 |    31.1% | $0.41 |    $0.15 |     1.6 |
|  11 | codex  |        5 |   2 |       28 |  17 |   3 |       71.8 |   43.8 |    29.9% | $0.42 |    $0.15 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       20.8 |    9.8 |    30.6% |       – |
| all sources | Chao2     |        12 |       29 |       11.0 |   49.5 |    31.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                                                         | where                                                                           | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A failed picking frame strands borrowed effect targets because the ID frame path never reclaims the pool, so repeated failures keep allocating new targets                                                                                     | packages/renderer/src/WeaselRenderer.ts:289 (renderIds / renderIdsAsync)        |     – |     0 | medium   |
| D2  | The shared ID-frame setup and cleanup never reclaims the effect target pool, so an effect group's draw that fails after borrowing a target strands it, and repeated failed ID-only frames grow GPU allocation until a color render or disposal | packages/renderer/src/WeaselRenderer.ts:280 (shared ID-frame setup and cleanup) |     1 |     1 | –        |
| D3  | Failed color frames accumulate text-layer GPU buffers                                                                                                                                                                                          | packages/renderer/src/WeaselRenderer.ts:230 (render)                            |     2 |     4 | medium   |
| D4  | Renderer construction can leave the device retained after it throws                                                                                                                                                                            | packages/renderer/src/WeaselRenderer.ts:72 (constructor)                        |     2 |     4 | medium   |
| D5  | Cold id renders inherit another frame's glyph bake budget                                                                                                                                                                                      | packages/renderer/src/WeaselRenderer.ts:277 (idFrame)                           |     2 |     5 | medium   |
| D6  | Retained shader output stays blank when its source is registered again                                                                                                                                                                         | packages/renderer/src/WeaselRenderer.ts:210 (render)                            |     2 |     1 | medium   |
| D7  | A path command can supply fill vertex colors without a fill                                                                                                                                                                                    | packages/renderer/src/DrawCommand.ts:43 (PathDrawCommand)                       |     2 |     4 | low      |
| D8  | An explicit full-image source rectangle can sample mipmaps                                                                                                                                                                                     | packages/renderer/src/DrawCommand.ts:241 (ImageDrawCommand)                     |     2 |     1 | low      |
| D9  | Id frames shift raw fragment coordinates for shaders on a tiled canvas                                                                                                                                                                         | packages/renderer/src/WeaselRenderer.ts:291 (idFrame)                           |     2 |     5 | medium   |
| D10 | ID frames mark offscreen-only images as visible on the canvas                                                                                                                                                                                  | packages/renderer/src/WeaselRenderer.ts:293 (idFrame)                           |     3 |     3 | medium   |
| D11 | The render documentation omits world-unit patterns from viewMatrix consumers                                                                                                                                                                   | packages/renderer/src/WeaselRenderer.ts:196 (render)                            |     3 |     2 | low      |
| D12 | Tile baking pins images as if the canvas drew them                                                                                                                                                                                             | packages/renderer/src/WeaselRenderer.ts:78 (constructor)                        |     4 |     1 | medium   |
| D13 | A disposed renderer can still resize its former canvas                                                                                                                                                                                         | packages/renderer/src/WeaselRenderer.ts:385 (resize)                            |     4 |     1 | medium   |
| D14 | A batch slot allocation failure can orphan earlier GPU allocations                                                                                                                                                                             | packages/renderer/src/batchBuffers.ts:179 (createSet)                           |     4 |     3 | low      |
| D15 | Shader bounds documentation promises clipping that custom vertex shaders can bypass                                                                                                                                                            | packages/renderer/src/DrawCommand.ts:320 (ShaderDrawCommand)                    |     4 |     1 | low      |
| D16 | WebGL context loss goes unnoticed until the canvas event runs                                                                                                                                                                                  | packages/renderer/src/WeaselRenderer.ts:153 (isContextLost)                     |     6 |     1 | medium   |
| D17 | WebGPU readback after resize can return pixels from the old canvas                                                                                                                                                                             | packages/renderer/src/WeaselRenderer.ts:386 (resize)                            |     6 |     1 | low      |
| D18 | The shader command contract excludes supported vertex-stage uniforms                                                                                                                                                                           | packages/renderer/src/DrawCommand.ts:302 (ShaderDrawCommand)                    |     6 |     1 | low      |
| D19 | A vertex-colored path accepts a fill that silently suppresses its vertex colors                                                                                                                                                                | packages/renderer/src/DrawCommand.ts:37 (PathDrawCommand)                       |     6 |     1 | low      |
| D20 | Program readiness ignores custom shaders that are still compiling                                                                                                                                                                              | packages/renderer/src/WeaselRenderer.ts:358 (programsReady)                     |     7 |     5 | medium   |
| D21 | Changing a pixel tolerance in place leaves retained paths drawn at the old tolerance                                                                                                                                                           | packages/renderer/src/WeaselRenderer.ts:220 (render)                            |     7 |     1 | medium   |
| D22 | registerProgram documents synchronous compile errors that WebGPU only reports later                                                                                                                                                            | packages/renderer/src/WeaselRenderer.ts:140 (registerProgram)                   |     7 |     4 | medium   |
| D23 | Shader command docs promise group color processing for WGSL modules that bypass it                                                                                                                                                             | packages/renderer/src/DrawCommand.ts:312 (ShaderDrawCommand)                    |     7 |     1 | low      |
| D24 | The group composite documentation omits source-out from the operators that erase uncovered pixels                                                                                                                                              | packages/renderer/src/DrawCommand.ts:92 (GroupDrawCommand.composite)            |     8 |     1 | low      |
| D25 | Alternating paint and picking evicts each frame's effect buffers                                                                                                                                                                               | packages/renderer/src/WeaselRenderer.ts:297 (idFrame)                           |     8 |     1 | low      |
| D26 | Packed full-image sprites skip the mipmaps that equivalent image commands use                                                                                                                                                                  | packages/renderer/src/DrawCommand.ts:272 (SpritesDrawCommand)                   |     9 |     2 | medium   |
| D27 | An ID query starts a canvas presentation pass on WebGPU                                                                                                                                                                                        | packages/renderer/src/WeaselRenderer.ts:308 (idFrame)                           |     9 |     2 | low      |
| D28 | Disposing the final WebGL renderer leaves a canvas restore listener attached                                                                                                                                                                   | packages/renderer/src/WeaselRenderer.ts:187 (dispose)                           |    10 |     1 | low      |
| D29 | Packed sprite documentation gives the wrong source origin for a mirrored cell                                                                                                                                                                  | packages/renderer/src/DrawCommand.ts:291 (SpritesDrawCommand)                   |    11 |     1 | medium   |
| D30 | Rectangular ID reads on a collapsed renderer return NaN coordinates                                                                                                                                                                            | packages/renderer/src/WeaselRenderer.ts:293 (idFrame)                           |    11 |     1 | low      |
