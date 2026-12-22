# renderer.gpu.webgpu.device: saturation

Repeated blind reviews of the area `renderer.gpu.webgpu.device` (9 files, 1040 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report renderer.gpu.webgpu.device` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.40 |    $0.08 |     1.9 |
|   3 | codex  |        7 |   3 |       10 |   6 |   4 |       13.0 |    3.0 |    25.7% | $0.39 |    $0.09 |     1.9 |
|   4 | codex  |        8 |   5 |       15 |  10 |   3 |       27.5 |   12.5 |    37.9% | $0.35 |    $0.09 |     1.5 |
|   5 | codex  |        8 |   0 |       15 |   6 |   5 |       17.9 |    2.9 |    14.1% | $0.46 |    $0.12 |     2.4 |
|   6 | codex  |        6 |   0 |       15 |   6 |   2 |       22.5 |    7.5 |    14.7% | $0.35 |    $0.14 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       16 |       26.5 |   10.5 |    17.3% |       – |
| all sources | Chao2     |         7 |       16 |        6.0 |   10.5 |    17.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                     | where                                                                           | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | an exception in the outsidePass callback leaves the ended render pass installed on Frame.pass, so later cleanup ends it a second time                                                      | packages/renderer/src/gpu/webgpu/wgpuFrame.ts:113 (outsidePass)                 |     – |     0 | medium   |
| D2  | An operation that throws after the current pass is closed leaves the ended render pass as the frame's current pass, so later cleanup ends it again and can invalidate work already encoded | packages/renderer/src/gpu/webgpu/wgpuFrame.ts:110                               |     1 |     1 | –        |
| D3  | Drawing into an ID attachment leaves its mipmaps stale                                                                                                                                     | packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:157 (beginPass)                |     2 |     3 | low      |
| D4  | Disposing a renderer leaves its canvas configured on the shared GPU device                                                                                                                 | packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:272 (dispose)                  |     2 |     1 | low      |
| D5  | The translucent atlas fixture leaves the decoded bitmap open                                                                                                                               | packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts:11 (straightAtlasUrl) |     2 |     5 | low      |
| D6  | A scissored WebGPU canvas pass can erase its neighboring pane                                                                                                                              | packages/renderer/src/gpu/webgpu/wgpuFrame.ts:149 (close)                       |     2 |     3 | high     |
| D7  | A custom WGSL vertex stage draws a partially clipped tile at the wrong scale                                                                                                               | packages/renderer/src/gpu/webgpu/wgpuFrame.ts:183 (applyViewport)               |     2 |     5 | medium   |
| D8  | Drawing overwrites a custom shader's u_targetHeight uniform                                                                                                                                | packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:189 (draw)                     |     2 |     4 | medium   |
| D9  | Canvas pixel reads can return the previous backing store after a resize                                                                                                                    | packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:263 (readCanvas)               |     3 |     3 | medium   |
| D10 | GPU resources deleted outside a pass can accumulate until the next draw or disposal                                                                                                        | packages/renderer/src/gpu/webgpu/wgpuFrame.ts:92 (retire)                       |     3 |     2 | medium   |
| D11 | Fragment outputs returned through a WGSL struct alias are masked off                                                                                                                       | packages/renderer/src/gpu/webgpu/wgpuPipelines.ts:80 (ensurePipeline)           |     3 |     1 | medium   |
| D12 | Resuming a pass after mipmap generation can make the generated mipmaps stale                                                                                                               | packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:130 (generateMipmaps)          |     4 |     1 | medium   |
| D13 | An explicit context can present into a different canvas from the one the renderer sizes                                                                                                    | packages/renderer/src/gpu/webgpu/openWebGPU.ts:32 (openWebGPU)                  |     4 |     1 | medium   |
| D14 | An invalid pipeline variant permanently disables valid variants of the same shader                                                                                                         | packages/renderer/src/gpu/webgpu/wgpuProgram.ts:174 (refusePipeline)            |     4 |     3 | medium   |
| D15 | An invalid WGSL hot replacement displaces the last working shader                                                                                                                          | packages/renderer/src/gpu/webgpu/wgpuProgram.ts:109 (constructor)               |     4 |     2 | medium   |
| D16 | WGSL setters still write uniforms that are excluded from lookup                                                                                                                            | packages/renderer/src/gpu/webgpu/wgpuProgram.ts:208 (lookupUniforms)            |     4 |     1 | low      |
