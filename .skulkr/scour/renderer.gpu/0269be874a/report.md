# renderer.gpu: saturation

Repeated blind reviews of the area `renderer.gpu` (17 files, 1674 lines) at the frozen commit
`0269be874a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.18, or 40 occasions have run.
Stopped: the next defect would cost about $2.54, over the limit of $2.18 (4× the $0.55 going rate). The next defect should cost about $2.54. `skulkr scour report renderer.gpu` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.18 |    $0.06 |     0.2 |
|   2 | claude |        3 |   3 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $1.46 |    $0.27 |     3.2 |
|   3 | claude |        2 |   2 |        8 |   8 |   0 |       26.7 |   18.7 |    87.5% | $1.46 |    $0.39 |     5.5 |
|   4 | claude |        2 |   1 |        9 |   7 |   2 |       18.2 |    9.2 |    53.5% | $1.12 |    $0.47 |     4.3 |
|   5 | claude |        3 |   1 |       10 |   6 |   4 |       13.6 |    3.6 |    32.1% | $1.02 |    $0.52 |     3.8 |
|   6 | claude |        3 |   1 |       11 |   6 |   4 |       14.8 |    3.8 |    27.9% | $1.21 |    $0.59 |     4.4 |
|   7 | claude |        2 |   1 |       12 |   7 |   3 |       19.0 |    7.0 |    32.2% | $1.43 |    $0.66 |     4.8 |
|   8 | claude |        0 |   0 |       12 |   7 |   3 |       19.1 |    7.1 |    32.8% | $1.69 |    $0.80 |     5.2 |
|   9 | claude |        3 |   1 |       13 |   6 |   5 |       16.2 |    3.2 |    22.6% | $1.30 |    $0.84 |     4.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        3 |          – |      – |        – |       – |
| claude         | Chao2     |         8 |       11 |       13.7 |    2.7 |    21.4% |       – |
| all sources    | Chao2     |         9 |       13 |       16.2 |    3.2 |    22.6% |       – |
| codex × claude | Chapman   |         – |       13 |       23.0 |   10.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                        | where                                                                                                                        | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A texImage2D throw in withTexture skips the unbind and cache update, so the binding cache goes stale and a later draw may skip a required texture bind        | packages/renderer/src/gpu/webgl/glCache.ts:218 (withTexture)                                                                 |     1 |     1 |      0 | medium   |
| D2  | A texImage2D throw during texture creation leaks the newly allocated texture handle, which is never deleted                                                   | packages/renderer/src/gpu/webgl/glCache.ts:218 (withTexture)                                                                 |     1 |     1 |      0 | medium   |
| D3  | A null fragment createShader throws before constructor cleanup, leaking the already-created vertex shader                                                     | packages/renderer/src/gpu/webgl/GlProgram.ts:61 (constructor)                                                                |     1 |     1 |      1 | low      |
| D4  | Rewriting a whole texture at the same size keeps the old image's mip levels, which go stale                                                                   | packages/renderer/src/gpu/webgl/glResources.ts:183 (writeTexture)                                                            |     2 |     0 |      2 | low      |
| D5  | Unpack pixel-store state is reset only at frame start (pack state is reset on every read), so an upload mid-frame can inherit unpack state left by other code | packages/renderer/src/gpu/webgl/WebGLDevice.ts:74 (beginFrame), packages/renderer/src/gpu/webgl/glResources.ts:140 (upload)  |     2 |     0 |      1 | low      |
| D6  | The buffer-write bounds check misses a source range that runs past the end of a subarray view                                                                 | packages/renderer/src/gpu/bufferWrite.ts:2 (bytesOf)                                                                         |     2 |     0 |      3 | medium   |
| D7  | A sampler the caller never set samples whatever texture unit 0 last held on WebGL, where WebGPU samples the transparent dummy                                 | packages/renderer/src/gpu/webgl/GlProgram.ts:229 (setTexture), packages/renderer/src/gpu/webgl/glCache.ts:208 (bindTextures) |     3 |     0 |      3 | medium   |
| D8  | After a context restore, GlProgram keeps polling COMPLETION_STATUS_KHR on a context whose parallel-compile extension was never re-enabled                     | packages/renderer/src/gpu/webgl/WebGLDevice.ts:31 (constructor), packages/renderer/src/gpu/webgl/GlProgram.ts:104 (ready)    |     3 |     0 |      2 | low      |
| D9  | Creating a program on a lost context throws a plain Error, though settle treats context loss as benign                                                        | packages/renderer/src/gpu/webgl/GlProgram.ts:93 (compile)                                                                    |     4 |     0 |      1 | low      |
| D10 | writeSubTexture has no bounds or length check, so on WebGL a patch that runs past the texture is dropped without any error                                    | packages/renderer/src/gpu/webgl/glResources.ts:194 (writeSubTexture)                                                         |     5 |     0 |      2 | low      |
| D11 | readCanvas returns zeros when the caller-supplied context was created without preserveDrawingBuffer                                                           | packages/renderer/src/gpu/webgl/WebGLDevice.ts:272 (readCanvasSync)                                                          |     6 |     0 |      1 | low      |
| D12 | ready() throws ShaderCompileError once on a failed link, then reports the program as ready on later calls                                                     | packages/renderer/src/gpu/webgl/GlProgram.ts:104 (ready)                                                                     |     7 |     0 |      2 | medium   |
| D13 | An ImageBitmap uploaded with premultiply: false loses its color channels where alpha is low, on WebGL only                                                    | packages/renderer/src/gpu/webgl/bitmapCanvas.ts:30 (withFlagHonoringSource)                                                  |     9 |     0 |      1 | medium   |
