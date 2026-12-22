# audio.testing: saturation

Repeated blind reviews of the area `audio.testing` (16 files, 1025 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.27, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.14. `skulkr scour report audio.testing` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.21 |    $0.18 |     0.1 |
|   3 | codex  |        1 |   1 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.14 |    $0.17 |     0.2 |
|   4 | codex  |       11 |  11 |       14 |  14 |   0 |       82.3 |   68.3 |    95.1% | $0.29 |    $0.06 |     1.2 |
|   5 | codex  |       10 |   2 |       16 |   8 |   8 |       19.2 |    3.2 |    22.2% | $0.26 |    $0.07 |     1.0 |
|   6 | codex  |       15 |   5 |       21 |  10 |   3 |       34.9 |   13.9 |    22.3% | $0.33 |    $0.07 |     1.5 |
|   7 | codex  |       11 |   0 |       21 |   8 |   4 |       27.9 |    6.9 |    13.4% | $0.28 |    $0.08 |     1.1 |
|   8 | codex  |       13 |   2 |       23 |   9 |   3 |       34.8 |   11.8 |    12.8% | $0.33 |    $0.09 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       20 |       24.8 |    4.8 |     7.9% |       – |
| all sources | Chao2     |         8 |       23 |        8.0 |   11.8 |    12.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                       | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|------:|----------|
| D1  | The fake context's _advance keeps incrementing currentTime and dispatching due source endings while the context is suspended                | packages/audio/src/testing/fakeAudioContext.ts:172 (_advance)               |     1 |     1 | low      |
| D2  | A Hann window of size two zeroes both samples, so the spectrum helper reports zero power for any input at the smallest accepted window size | packages/audio/src/testing/spectrum.ts:44                                   |     2 |     1 | low      |
| D3  | An exception in the first-quantum worklet callback skips resume and disposal, leaving offline rendering suspended                           | packages/audio/src/testing/renderEngine.ts:75                               |     3 |     1 | low      |
| D4  | Media elements can be routed a second time through a different fake context                                                                 | packages/audio/src/testing/fakeAudioContext.ts:156 (createFakeAudioContext) |     4 |     5 | medium   |
| D5  | Sources started in the past can end immediately                                                                                             | packages/audio/src/testing/fakeSources.ts:50 (createFakeBufferSource)       |     4 |     2 | medium   |
| D6  | Mid-playback rate changes retroactively change the buffer's elapsed playback                                                                | packages/audio/src/testing/fakeSources.ts:97 (bufferEnd)                    |     4 |     3 | medium   |
| D7  | Disposing the mixer leaves voices counted as sounding                                                                                       | packages/audio/src/testing/fakeProcessor.ts:40 (createFakeProcessor)        |     4 |     5 | medium   |
| D8  | A processor created on an advanced clock renders from time zero                                                                             | packages/audio/src/testing/fakeProcessor.ts:29 (createFakeProcessor)        |     4 |     5 | medium   |
| D9  | A second worklet harness timer can replace or cancel the scheduler pass                                                                     | packages/audio/src/testing/workletHarness.ts:18 (workletHarness)            |     4 |     5 | medium   |
| D10 | A partial run advances the clock by a full pass                                                                                             | packages/audio/src/testing/workletHarness.ts:47 (workletHarness)            |     4 |     5 | medium   |
| D11 | Engine options can bypass the infrastructure owned by the worklet harness                                                                   | packages/audio/src/testing/workletHarness.ts:21 (workletHarness)            |     4 |     5 | medium   |
| D12 | Worklet restore leaves the fake module loader installed on the context                                                                      | packages/audio/src/testing/fakeWorklet.ts:65 (installFakeWorklet)           |     4 |     5 | medium   |
| D13 | Worker restore leaves URL methods present in environments where they started absent                                                         | packages/audio/src/testing/fakeWorker.ts:82 (stubWorkerGlobals)             |     4 |     2 | low      |
| D14 | The spectral centroid excludes DC power                                                                                                     | packages/audio/src/testing/spectrum.ts:86 (centroid)                        |     4 |     5 | low      |
| D15 | The graph test node loses an input named __proto__                                                                                          | packages/audio/src/testing/graphHarness.ts:24 (testNode)                    |     5 |     3 | low      |
| D16 | Peak detection drops tones in the highest represented bin                                                                                   | packages/audio/src/testing/spectrum.ts:96 (peaks)                           |     5 |     3 | low      |
| D17 | Failed worklet harness setup leaves the worklet globals installed                                                                           | packages/audio/src/testing/workletHarness.ts:14 (workletHarness)            |     6 |     2 | medium   |
| D18 | Worklet restore creates global properties that were absent before the fake was installed                                                    | packages/audio/src/testing/fakeWorklet.ts:65 (restore)                      |     6 |     1 | low      |
| D19 | The offline render ignores asynchronous booking callbacks                                                                                   | packages/audio/src/testing/renderEngine.ts:71 (render)                      |     6 |     1 | medium   |
| D20 | Pause validation can accept a time at or beyond the rendered buffer's end                                                                   | packages/audio/src/testing/renderEngine.ts:42 (renderEngineStereo)          |     6 |     1 | low      |
| D21 | A partial clock advance can report a future worklet note as sounding                                                                        | packages/audio/src/testing/fakeProcessor.ts:36 (createFakeProcessor.render) |     6 |     1 | medium   |
| D22 | A short nonzero audio clip is reported as an all-zero spectrum                                                                              | packages/audio/src/testing/spectrum.ts:52 (powerSpectrum)                   |     8 |     1 | medium   |
| D23 | Duplicate graph fixture port names leave a connected input behind                                                                           | packages/audio/src/testing/graphHarness.ts:25 (testNode)                    |     8 |     1 | low      |
