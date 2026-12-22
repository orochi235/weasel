# renderer.testing.parity: saturation

Repeated blind reviews of the area `renderer.testing.parity` (5 files, 731 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report renderer.testing.parity` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        8 |   8 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.26 |    $0.04 |     1.0 |
|   3 | codex  |        8 |   3 |       12 |   7 |   5 |       15.3 |    3.3 |    24.0% | $0.28 |    $0.06 |     1.2 |
|   4 | codex  |        6 |   1 |       13 |   7 |   2 |       22.2 |    9.2 |    25.6% | $0.26 |    $0.07 |     0.9 |
|   5 | codex  |        9 |   1 |       14 |   5 |   3 |       17.3 |    3.3 |    12.0% | $0.29 |    $0.09 |     1.3 |
|   6 | codex  |       10 |   3 |       17 |   8 |   0 |       40.3 |   23.3 |    18.0% | $0.27 |    $0.09 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       18 |       48.9 |   30.9 |    20.1% |       – |
| all sources | Chao2     |         7 |       18 |        6.0 |   30.9 |    20.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                            | where                                                                                                                     | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Parity readback comparison ignores buffer length mismatch; truncated second buffer gives NaN deltas and can report zero mismatches                                                                | packages/renderer/src/testing/parityHarness.ts:228                                                                        |     – |     0 | low      |
| D2  | Parity diff never compares buffer lengths: extra trailing pixels in the second buffer are ignored and can report zero mismatches, and a shorter second buffer can make the maximum difference NaN | packages/renderer/src/testing/parityHarness.ts:224                                                                        |     1 |     1 | low      |
| D3  | The GL recorder retains program lookup tables after the program is deleted                                                                                                                        | packages/renderer/src/testing/glRecorder.ts:184 (createGLRecorder)                                                        |     2 |     5 | low      |
| D4  | The fake GPU returns an undefined width for a texture whose extent is given as a dictionary                                                                                                       | packages/renderer/src/testing/fakeGpuDevice.ts:63 (texture)                                                               |     2 |     4 | low      |
| D5  | Reconfiguring the fake canvas leaves the old current texture active                                                                                                                               | packages/renderer/src/testing/fakeGpuDevice.ts:116 (configure)                                                            |     2 |     3 | medium   |
| D6  | The fake canvas context throws when parity teardown calls unconfigure                                                                                                                             | packages/renderer/src/testing/fakeGpuDevice.ts:115 (fakeGpuDevice)                                                        |     2 |     3 | medium   |
| D7  | A positive group alpha bias makes the transparent test paint visible                                                                                                                              | packages/renderer/src/testing/ownDrawPaint.ts:16 (registerOwnDrawPaint)                                                   |     2 |     1 | low      |
| D8  | Opening parity backends masks the failure to acquire WebGL2                                                                                                                                       | packages/renderer/src/testing/parityHarness.ts:134 (openBackends)                                                         |     2 |     5 | medium   |
| D9  | Overlapping parity scopes can assign validation errors to the wrong frame                                                                                                                         | packages/renderer/src/testing/parityHarness.ts:111 (scoped)                                                               |     2 |     5 | medium   |
| D10 | A bound WebGL pixel-pack buffer can silently zero a parity readback                                                                                                                               | packages/renderer/src/testing/parityHarness.ts:176 (readGl)                                                               |     2 |     1 | low      |
| D11 | The fake device still maps buffers after device loss                                                                                                                                              | packages/renderer/src/testing/fakeGpuDevice.ts:54 (fakeGpuDevice)                                                         |     3 |     3 | medium   |
| D12 | Releasing and immediately reopening the parity device reuses the doomed device                                                                                                                    | packages/renderer/src/testing/parityHarness.ts:170 (releaseDevice)                                                        |     3 |     1 | medium   |
| D13 | Parity readbacks keep the original dimensions after a resize                                                                                                                                      | packages/renderer/src/testing/parityHarness.ts:176 (readGl), packages/renderer/src/testing/parityHarness.ts:188 (readGpu) |     3 |     3 | medium   |
| D14 | When WebGPU construction fails, openBackends leaves a configured canvas behind                                                                                                                    | packages/renderer/src/testing/parityHarness.ts:150 (openBackends)                                                         |     4 |     3 | medium   |
| D15 | Assigning a data property on the WebGL recorder leaves its old value visible on later reads                                                                                                       | packages/renderer/src/testing/glRecorder.ts:274 (createGLRecorder)                                                        |     5 |     1 | low      |
| D16 | The fake device puts validation errors in scopes for other error types                                                                                                                            | packages/renderer/src/testing/fakeGpuDevice.ts:40 (fakeGpuDevice)                                                         |     6 |     1 | low      |
| D17 | A synchronous readback setup failure leaks the staging buffer                                                                                                                                     | packages/renderer/src/testing/parityHarness.ts:193 (readGpu)                                                              |     6 |     1 | low      |
| D18 | Multisampled parity skips canvas borders even for flat fills                                                                                                                                      | packages/renderer/src/testing/parityHarness.ts:210 (interior)                                                             |     6 |     1 | medium   |
