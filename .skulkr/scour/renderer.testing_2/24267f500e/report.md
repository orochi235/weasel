# renderer.testing_2: saturation

Repeated blind reviews of the area `renderer.testing_2` (10 files, 622 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D23 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report renderer.testing_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        5 |   5 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.34 |    $0.08 |     1.3 |
|   3 | codex  |        7 |   4 |       10 |   7 |   3 |       15.4 |    5.4 |    37.7% | $0.29 |    $0.08 |     1.2 |
|   4 | codex  |        7 |   4 |       14 |   9 |   3 |       24.1 |   10.1 |    35.1% | $0.32 |    $0.08 |     1.3 |
|   5 | codex  |        8 |   3 |       17 |  12 |   0 |       69.8 |   52.8 |    39.6% | $0.33 |    $0.08 |     1.3 |
|   6 | codex  |        6 |   0 |       17 |   8 |   4 |       23.7 |    6.7 |    18.0% | $0.33 |    $0.10 |     1.5 |
|   7 | codex  |        4 |   4 |       21 |  12 |   4 |       36.4 |   15.4 |    26.3% | $0.29 |    $0.10 |     1.0 |
|   8 | codex  |        8 |   5 |       26 |  14 |   7 |       38.3 |   12.3 |    25.0% | $0.39 |    $0.09 |     1.7 |
|   9 | codex  |        5 |   2 |       28 |  14 |   8 |       38.9 |   10.9 |    22.7% | $0.33 |    $0.10 |     1.2 |
|  10 | codex  |        5 |   1 |       29 |  14 |   7 |       41.6 |   12.6 |    21.4% | $0.30 |    $0.11 |     1.1 |
|  11 | codex  |        5 |   0 |       29 |  12 |   8 |       37.2 |    8.2 |    16.5% | $0.30 |    $0.12 |     1.1 |
|  12 | codex  |        5 |   1 |       30 |  12 |   8 |       38.3 |    8.3 |    15.5% | $0.32 |    $0.12 |     1.2 |
|  13 | codex  |        4 |   3 |       33 |  15 |   8 |       46.0 |   13.0 |    18.9% | $0.34 |    $0.12 |     1.3 |
|  14 | codex  |        5 |   2 |       35 |  15 |  10 |       45.4 |   10.4 |    17.4% | $0.40 |    $0.13 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        6 |        6.8 |    0.8 |    11.1% |       – |
| all sources | Chao2     |        15 |       36 |       14.0 |   11.9 |    18.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                      | where                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Vertex upload tracker records float writes to any buffer target, misattributing them to the last ARRAY_BUFFER or throwing a misleading missing-stride error                                                 | packages/renderer/src/testing/vertexUploads.ts:68                         |     – |     0 | low      |
| D2  | The vertex upload tracker accepts float buffer uploads regardless of target, so a write to a non-ARRAY_BUFFER target is reported under a vertex buffer's stride or raises a misleading missing-stride error | packages/renderer/src/testing/vertexUploads.ts:68                         |     1 |     1 | –        |
| D3  | Vertex upload tracking forgets the live buffer binding when the log resets                                                                                                                                  | packages/renderer/src/testing/vertexUploads.ts:53 (createUploadTracker)   |     2 |     5 | medium   |
| D4  | Vertex upload tracking includes floats outside WebGL2 source windows                                                                                                                                        | packages/renderer/src/testing/vertexUploads.ts:38 (payload)               |     2 |     4 | low      |
| D5  | The vertex upload tracker retains deleted buffer handles                                                                                                                                                    | packages/renderer/src/testing/vertexUploads.ts:47 (createUploadTracker)   |     2 |     5 | low      |
| D6  | Stroke comparison edges ignore the mesh origin                                                                                                                                                              | packages/renderer/src/testing/trimClip.ts:90 (edgesOf)                    |     2 |     3 | low      |
| D7  | Stencil padding reads missing coordinates on a supported implicit-start path                                                                                                                                | packages/renderer/src/testing/stencilledEvenOdd.ts:19 (stencilledEvenOdd) |     2 |     2 | low      |
| D8  | Stencil padding adds a stroked contour to aligned-stroke fixtures                                                                                                                                           | packages/renderer/src/testing/stencilledEvenOdd.ts:19 (stencilledEvenOdd) |     3 |     5 | medium   |
| D9  | Edge comparison accepts screen-pixel widths without resolving them                                                                                                                                          | packages/renderer/src/testing/trimClip.ts:83 (edgesOf)                    |     3 |     1 | low      |
| D10 | The CPU reference still requires the trimmed-ribbon shader to compile                                                                                                                                       | packages/renderer/src/testing/trimClip.ts:50 (paint)                      |     3 |     1 | low      |
| D11 | An explicit zero upload length is read as an empty window                                                                                                                                                   | packages/renderer/src/testing/vertexUploads.ts:40 (payload)               |     3 |     4 | low      |
| D12 | The recorder context's batch upload reader treats an explicit zero length as an empty upload                                                                                                                | packages/renderer/src/testing/recorderCtx.ts:88 (batchUpload)             |     4 |     2 | low      |
| D13 | An incidental layout change retroactively changes the stride of earlier uploads                                                                                                                             | packages/renderer/src/testing/vertexUploads.ts:65 (createUploadTracker)   |     4 |     1 | low      |
| D14 | The stencil fixture can remain batchable when a path starts with a repeated point                                                                                                                           | packages/renderer/src/testing/stencilledEvenOdd.ts:19 (stencilledEvenOdd) |     4 |     2 | low      |
| D15 | The cut-location helper throws for an empty parsed path                                                                                                                                                     | packages/renderer/src/testing/trimClip.ts:75 (cutsOf)                     |     4 |     1 | low      |
| D16 | The staged vertex reader drops a run when the recorder log is cleared between same-program draws                                                                                                            | packages/renderer/src/testing/recorderCtx.ts:105 (stagedVertices)         |     5 |     1 | low      |
| D17 | The cut-position helper ignores supported trim endpoint forms and pacing                                                                                                                                    | packages/renderer/src/testing/trimClip.ts:74 (cutsOf)                     |     5 |     1 | low      |
| D18 | Trim paint comparisons keep all temporary WebGL contexts alive until the test ends                                                                                                                          | packages/renderer/src/testing/trimClip.ts:46 (paint)                      |     5 |     2 | low      |
| D19 | Upload stride depends on the last configured VAO until a draw occurs                                                                                                                                        | packages/renderer/src/testing/recordedVertices.ts:60 (recordVertexState)  |     7 |     4 | low      |
| D20 | The recorder keeps a deleted bound vertex array active                                                                                                                                                      | packages/renderer/src/testing/recordedVertices.ts:41 (recordVertexState)  |     7 |     3 | low      |
| D21 | The CPU-reference test always reports zero clipped-program binds                                                                                                                                            | packages/renderer/src/testing/trimClip.ts:38 (paint)                      |     7 |     5 | medium   |
| D22 | The even-odd stencil comparison can pass with both fills missing                                                                                                                                            | packages/renderer/src/testing/trimClip.ts:324 (stencilCases)              |     7 |     1 | medium   |
| D23 | A disabled vertex attribute can make an unrelated upload look like batch geometry                                                                                                                           | packages/renderer/src/testing/recordedVertices.ts:74 (recordVertexState)  |     8 |     5 | medium   |
| D24 | An unrelated draw discards a pending batch upload                                                                                                                                                           | packages/renderer/src/testing/recorderCtx.ts:105 (stagedVertices)         |     8 |     2 | low      |
| D25 | Upload tracker callers can overwrite the recorder's historical data                                                                                                                                         | packages/renderer/src/testing/vertexUploads.ts:27 (createUploadTracker)   |     8 |     2 | low      |
| D26 | Direct recorder contexts always bypass the instanced text layer                                                                                                                                             | packages/renderer/src/testing/recorderCtx.ts:51 (createRecorderCtx)       |     8 |     1 | medium   |
| D27 | Curved trim comparisons excuse missing coverage well inside the stroke                                                                                                                                      | packages/renderer/src/testing/trimClip.ts:135 (offCuts)                   |     8 |     1 | medium   |
| D28 | The whole-trim comparison passes when both strokes disappear                                                                                                                                                | packages/renderer/src/testing/trimClip.ts:282 (wholeCases)                |     9 |     2 | medium   |
| D29 | The trim comparison excuses pixels next to triangles excluded by the window                                                                                                                                 | packages/renderer/src/testing/trimClip.ts:92 (edgesOf)                    |     9 |     2 | medium   |
| D30 | Multisample comparisons can pass on a single-sample drawing buffer                                                                                                                                          | packages/renderer/src/testing/trimClip.ts:31 (paint)                      |    10 |     1 | low      |
| D31 | A single recorded stride silently misdescribes packed attribute blocks                                                                                                                                      | packages/renderer/src/testing/recordedVertices.ts:74 (recordVertexState)  |    12 |     1 | low      |
| D32 | Deleted vertex buffers can still supply a draw's recorded layout                                                                                                                                            | packages/renderer/src/testing/recordedVertices.ts:40 (recordVertexState)  |    13 |     2 | low      |
| D33 | Trim reference edges use a fixed one-unit seam, which is wrong under scaled views                                                                                                                           | packages/renderer/src/testing/trimClip.ts:84 (edgesOf)                    |    13 |     2 | low      |
| D34 | A reference buffer shorter than expected can make offCuts pass missing pixels                                                                                                                               | packages/renderer/src/testing/trimClip.ts:126 (offCuts)                   |    13 |     1 | low      |
| D35 | An upload to a buffer whose VAO is no longer bound loses the stride already known for it                                                                                                                    | packages/renderer/src/testing/recordedVertices.ts:68 (recordVertexState)  |    14 |     1 | medium   |
| D36 | Whole-trim comparisons can pass without the clipped ribbon ever being exercised                                                                                                                             | packages/renderer/src/testing/trimClip.ts:290 (wholeCases)                |    14 |     1 | medium   |
