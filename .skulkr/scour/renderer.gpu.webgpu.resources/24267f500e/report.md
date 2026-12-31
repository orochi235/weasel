# renderer.gpu.webgpu.resources: saturation

Repeated blind reviews of the area `renderer.gpu.webgpu.resources` (10 files, 1142 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.40, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.40. `skulkr ledger report renderer.gpu.webgpu.resources` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       11 |  10 |       11 |  10 |   1 |       22.3 |   11.3 |    69.4% | $0.37 |    $0.03 |     2.6 |
|   3 | codex  |        8 |   2 |       13 |   7 |   5 |       16.3 |    3.3 |    20.4% | $0.26 |    $0.05 |     1.8 |
|   4 | codex  |        9 |   2 |       15 |   7 |   3 |       21.1 |    6.1 |    18.8% | $0.32 |    $0.06 |     2.2 |
|   5 | codex  |        9 |   1 |       16 |   5 |   6 |       17.7 |    1.7 |     8.2% | $0.29 |    $0.08 |     2.0 |
|   6 | codex  |        4 |   4 |       20 |   9 |   6 |       25.6 |    5.6 |    16.9% | $0.40 |    $0.08 |     1.8 |
|   7 | codex  |        4 |   1 |       21 |   7 |   9 |       23.3 |    2.3 |    10.7% | $0.38 |    $0.10 |     1.6 |
|   8 | codex  |        2 |   0 |       21 |   7 |   7 |       24.1 |    3.1 |    11.3% | $0.43 |    $0.12 |     2.0 |
|   9 | codex  |        4 |   1 |       22 |   8 |   6 |       26.7 |    4.7 |    13.0% | $0.44 |    $0.13 |     2.1 |
|  10 | codex  |        2 |   2 |       24 |  10 |   6 |       31.5 |    7.5 |    16.3% | $0.42 |    $0.14 |     2.0 |
|  11 | codex  |        1 |   1 |       25 |  11 |   6 |       34.2 |    9.2 |    18.0% | $0.54 |    $0.15 |     2.8 |
|  12 | codex  |        3 |   3 |       28 |  14 |   6 |       43.0 |   15.0 |    22.4% | $0.42 |    $0.15 |     1.9 |
|  13 | codex  |        1 |   0 |       28 |  13 |   7 |       39.1 |   11.1 |    20.2% | $0.36 |    $0.17 |     1.7 |
|  14 | codex  |        3 |   3 |       31 |  16 |   7 |       48.0 |   17.0 |    24.2% | $0.52 |    $0.17 |     2.7 |
|  15 | codex  |        2 |   1 |       32 |  16 |   8 |       46.9 |   14.9 |    23.3% | $0.42 |    $0.17 |     1.9 |
|  16 | codex  |        2 |   1 |       33 |  16 |   9 |       46.3 |   13.3 |    22.6% | $0.48 |    $0.18 |     2.3 |
|  17 | codex  |        3 |   1 |       34 |  17 |   7 |       53.4 |   19.4 |    23.4% | $0.57 |    $0.20 |     3.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        6 |       10.5 |    4.5 |    32.7% |       – |
| all sources | Chao2     |        18 |       34 |       17.0 |   19.5 |    23.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                                                                                                           | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | WebGPU mipmap generation drops the outer texels in a 3-to-1 reduction, which can erase thin features and bias color or opacity.                       | packages/renderer/src/gpu/webgpu/wgpuUtility.ts:29                                                                                                              |     1 |     5 | medium   |
| D2  | Generating mipmaps for a target texture makes its next render pass invalid                                                                            | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:75 (createTarget)                                                                                               |     2 |     4 | medium   |
| D3  | A rejected resized image upload replaces the last good texture                                                                                        | packages/renderer/src/gpu/webgpu/wgpuResources.ts:215 (writeTexture)                                                                                            |     2 |     2 | medium   |
| D4  | A rejected initial image upload leaves its allocation without explicit cleanup                                                                        | packages/renderer/src/gpu/webgpu/wgpuResources.ts:154 (createTexture)                                                                                           |     2 |     1 | low      |
| D5  | Resolving new color into a mipmapped target leaves its old color visible when minified                                                                | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:196 (encodeResolve)                                                                                             |     2 |     4 | medium   |
| D6  | A zero-area texture patch disables valid mipmaps                                                                                                      | packages/renderer/src/gpu/webgpu/wgpuResources.ts:232 (writeSubTexture)                                                                                         |     2 |     1 | low      |
| D7  | Straight-alpha bitmap uploads can corrupt a font atlas                                                                                                | packages/renderer/src/gpu/webgpu/wgpuResources.ts:177 (upload)                                                                                                  |     2 |     2 | medium   |
| D8  | A pass from a second renderer overwrites the first renderer's region on a shared canvas                                                               | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:158 (CanvasTarget.finish)                                                                                       |     2 |     1 | medium   |
| D9  | Viewport clipping shifts custom vertices with a non-unit perspective divisor                                                                          | packages/renderer/src/gpu/webgpu/wgsl/common.ts:23 (weasel_clip)                                                                                                |     2 |     4 | medium   |
| D10 | A vertex diagnostic attribute prevents a complete WGSL module from registering                                                                        | packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:73 (declaresEntryPoints)                                                                                 |     2 |     4 | low      |
| D11 | A zero-feather vignette passes equal edges to smoothstep                                                                                              | packages/renderer/src/gpu/webgpu/wgsl/effects.ts:37 (VIGNETTE_EFFECT_WGSL effect)                                                                               |     2 |     2 | low      |
| D12 | Stencil clear pipelines accumulate for masks with identical low eight bits                                                                            | packages/renderer/src/gpu/webgpu/wgpuUtility.ts:56 (UtilityDraws.clear)                                                                                         |     3 |     2 | low      |
| D13 | Replacing an active target's pixels leaves the pass drawing into the old texture                                                                      | packages/renderer/src/gpu/webgpu/wgpuResources.ts:220 (writeTexture)                                                                                            |     3 |     2 | medium   |
| D14 | Kit shader assembly puts user WGSL directives after declarations.                                                                                     | packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:85 (assembleCustomWgsl)                                                                                  |     4 |     1 | medium   |
| D15 | Resizing a target texture leaves the rest of the framebuffer at its old dimensions.                                                                   | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:75 (createTarget)                                                                                               |     4 |     2 | medium   |
| D16 | Target memory accounting omits allocated mip levels.                                                                                                  | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:74 (createTarget)                                                                                               |     5 |     1 | low      |
| D17 | Resolving into a multisampled destination throws after encoding a render pass                                                                         | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:242 (encodeResolve)                                                                                             |     6 |     4 | medium   |
| D18 | Canvas pixels from before a resize can reappear                                                                                                       | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:178 (CanvasTarget.frameTexture)                                                                                 |     6 |     4 | medium   |
| D19 | Empty targets can report zero bytes for allocated attachments                                                                                         | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:100 (createTarget)                                                                                              |     6 |     3 | low      |
| D20 | A fully clipped resolve allocates a full-size intermediate texture                                                                                    | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:226 (encodeResolve)                                                                                             |     6 |     1 | low      |
| D21 | A semicolon inside a WGSL directive comment breaks shader assembly                                                                                    | packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:105 (assembleCustomWgsl), packages/renderer/src/gpu/webgpu/wgsl/effectPrelude.ts:39 (assembleEffectWgsl) |     7 |     1 | low      |
| D22 | A valid WGSL stage attribute written with spaces is not recognized as an entry point, so a complete custom module is sent through the snippet wrapper | packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:92 (declaresEntryPoints)                                                                                 |     9 |     1 | low      |
| D23 | Decoded image uploads to an r8 texture fail WebGPU validation                                                                                         | packages/renderer/src/gpu/webgpu/wgpuResources.ts:195 (upload)                                                                                                  |    10 |     2 | medium   |
| D24 | Id readback exposes the backing pixel of a zero-sized id attachment                                                                                   | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:268 (encodeReadIds)                                                                                             |    10 |     1 | low      |
| D25 | An oversized registered texture is cached as a failed GPU resource                                                                                    | packages/renderer/src/gpu/webgpu/wgpuResources.ts:149 (gpuTexture)                                                                                              |    11 |     1 | medium   |
| D26 | Replacing a texture with an oversized one discards the previous good texture and installs an invalid GPU handle                                       | packages/renderer/src/gpu/webgpu/wgpuResources.ts:246 (writeTexture)                                                                                            |    12 |     1 | medium   |
| D27 | Resolving a single-sampled target into itself can invalidate the submission                                                                           | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:256 (encodeResolve)                                                                                             |    12 |     1 | low      |
| D28 | A whole-module WGSL shader silently drops a separately supplied vertex stage                                                                          | packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts:99 (wgslModuleOf)                                                                                        |    12 |     1 | low      |
| D29 | Oversized multisampled targets bypass the texture size check                                                                                          | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:88 (createTarget)                                                                                               |    14 |     3 | medium   |
| D30 | The README's whole-module rule fails for registered WGSL effects                                                                                      | packages/renderer/src/gpu/webgpu/wgsl/effectPrelude.ts:38 (assembleEffectWgsl)                                                                                  |    14 |     1 | low      |
| D31 | Resizing after a canvas pass split can invalidate unrelated GPU commands                                                                              | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:206 (CanvasTarget.finish)                                                                                       |    14 |     1 | medium   |
| D32 | Large high-DPI canvases create invalid WebGPU attachments                                                                                             | packages/renderer/src/gpu/webgpu/wgpuTargets.ts:174 (CanvasTarget.ensure)                                                                                       |    15 |     3 | medium   |
| D33 | A registered SVG image element can abort its first WebGPU draw when it is uploaded                                                                    | packages/renderer/src/gpu/webgpu/wgpuResources.ts:200 (upload)                                                                                                  |    16 |     1 | medium   |
| D34 | Compositing an isolated group drops alpha bias inside transparent painted areas                                                                       | packages/renderer/src/gpu/webgpu/wgsl/composite.ts:31 (fs)                                                                                                      |    17 |     1 | medium   |
