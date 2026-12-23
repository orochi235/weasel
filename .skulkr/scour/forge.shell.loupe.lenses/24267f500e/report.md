# forge.shell.loupe.lenses: saturation

Repeated blind reviews of the area `forge.shell.loupe.lenses` (8 files, 896 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D11 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report forge.shell.loupe.lenses` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.96 |    $0.32 |     1.7 |
|   2 | claude |        1 |   0 |        3 |   2 |   1 |        3.3 |    0.3 |    25.0% | $0.78 |    $0.58 |     2.4 |
|   3 | claude |        3 |   1 |        4 |   2 |   1 |        4.3 |    0.3 |    19.0% | $0.62 |    $0.59 |     1.9 |
|   4 | claude |        1 |   1 |        5 |   3 |   1 |        6.1 |    1.1 |    30.7% | $0.76 |    $0.62 |     2.3 |
|   5 | claude |        1 |   0 |        5 |   3 |   1 |        6.2 |    1.2 |    28.6% | $0.70 |    $0.76 |     2.0 |
|   6 | claude |        3 |   1 |        6 |   4 |   0 |       11.0 |    5.0 |    29.4% | $0.60 |    $0.74 |     6.4 |
|   7 | codex  |        2 |   1 |        8 |   6 |   0 |       20.9 |   12.9 |    40.2% | $0.14 |    $0.57 |     0.2 |
|   8 | codex  |        4 |   4 |       12 |  10 |   0 |       51.4 |   39.4 |    53.8% | $0.40 |    $0.41 |     1.8 |
|   9 | codex  |        5 |   3 |       15 |  11 |   2 |       41.9 |   26.9 |    45.7% | $0.35 |    $0.35 |     1.4 |
|  10 | codex  |        5 |   3 |       18 |  14 |   0 |       99.9 |   81.9 |    49.2% | $0.40 |    $0.32 |     1.9 |
|  11 | codex  |        6 |   2 |       20 |  13 |   3 |       45.6 |   25.6 |    36.5% | $0.49 |    $0.31 |     2.1 |
|  12 | codex  |        5 |   1 |       21 |  13 |   2 |       59.7 |   38.7 |    32.4% | $0.43 |    $0.32 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       13 |       22.8 |    9.8 |    24.5% |       – |
| all sources    | Chao2     |        13 |       22 |       12.0 |   89.0 |    80.2% |       – |
| claude × codex | Chapman   |         – |       21 |      111.0 |   90.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                 | where                                                                    | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Recursive undefined-stripping overflows on cyclic story state/config before the guarded JSON check, bypassing STATE_UNSENDABLE/CONFIG_UNSENDABLE and throwing outside the lens's request error handler | packages/forge/src/shell/loupe/capturePayload.ts:88                      |     7 |      0 |     1 | medium   |
| D2  | Capture payload omits the story's declared globals, so Pixels capture runs under different host conditions (e.g. light vs dark mode) than Live                                                         | packages/forge/src/shell/loupe/capturePayload.ts:125                     |     – |      0 |     0 | medium   |
| D3  | A Pixels capture still in flight for a key the lens has moved off overwrites the fresh shot after the lens moves back to that key                                                                      | packages/forge/src/shell/loupe/pixelsLens.ts:113 (attachPixelsLens, run) |     1 |      5 |     0 | medium   |
| D4  | A custom comparison with DPR 0 is labeled "As it is" but is captured at the clamped minimum DPR                                                                                                        | packages/forge/src/shell/loupe/conditions.ts:100 (describeComparison)    |     1 |      1 |     0 | low      |
| D5  | A comparison arg holding an object or array is labeled "Arg x = [object Object]"                                                                                                                       | packages/forge/src/shell/loupe/conditions.ts:99 (describeComparison)     |     1 |      3 |     0 | low      |
| D6  | When a Pixels lens's side changes while a capture of the same payload is in flight, the lens never requests a capture for the new side                                                                 | packages/forge/src/shell/loupe/pixelsLens.ts:121 (attachPixelsLens, run) |     3 |      1 |     0 | low      |
| D7  | Capture lays the story out at its host's width rounded to whole px instead of the width it is shown at                                                                                                 | packages/forge/src/shell/loupe/capturePayload.ts:94 (capturePayload)     |     4 |      1 |     0 | low      |
| D8  | A story whose box exceeds the capture's device-pixel limit fails at the server instead of being reported unavailable, and every remeasure posts it again                                               | packages/forge/src/shell/loupe/capturePayload.ts:92 (capturePayload)     |     6 |      1 |     0 | low      |
| D9  | A failed capture for a target the lens has left overwrites the current no-story message with a stale error, because clearing the target leaves the pending token in place                              | packages/forge/src/shell/loupe/pixelsLens.ts:124 (attachPixelsLens)      |     7 |      0 |     1 | low      |
| D10 | A refused Pixels capture leaves the lens blank or showing an old image                                                                                                                                 | packages/forge/src/shell/loupe/pixelsLens.ts:123 (attachPixelsLens)      |     8 |      0 |     1 | medium   |
| D11 | A Live Contrast readout can continuously invalidate itself while the story is idle                                                                                                                     | packages/forge/src/shell/loupe/liveSource.ts:57 (createWatcher)          |     8 |      0 |     5 | medium   |
| D12 | A Pixels cell reuses a stale capture when only an input object's rendering order (key order) changes                                                                                                   | packages/forge/src/shell/loupe/pixelsLens.ts:46 (aim)                    |     8 |      0 |     3 | medium   |
| D13 | An oversized Pixels target stops being watched for the resize that would make it capturable                                                                                                            | packages/forge/src/shell/loupe/pixelsLens.ts:151 (attachPixelsLens)      |     8 |      0 |     3 | medium   |
| D14 | A superseded Pixels capture retries even while the grid is already capturing the same image                                                                                                            | packages/forge/src/shell/loupe/pixelsLens.ts:128 (attachPixelsLens)      |     9 |      0 |     1 | medium   |
| D15 | A stalled capture blocks retries for an unchanged Pixels target                                                                                                                                        | packages/forge/src/shell/loupe/pixelsLens.ts:171 (attachPixelsLens)      |     9 |      0 |     1 | medium   |
| D16 | Capture can erase a state field that the story uses as a presence flag                                                                                                                                 | packages/forge/src/shell/loupe/capturePayload.ts:93 (capturePayload)     |     9 |      0 |     1 | low      |
| D17 | Repeated measures keep postponing a Pixels capture even when its target stays fixed                                                                                                                    | packages/forge/src/shell/loupe/pixelsLens.ts:171 (measure)               |    10 |      0 |     3 | medium   |
| D18 | The live lens registry retains the IDs of closed trials that never had a lens                                                                                                                          | packages/forge/src/shell/loupe/liveLenses.ts:51 (forTrial)               |    10 |      0 |     2 | low      |
| D19 | A pending Pixels capture can finish under the wrong side after a comparison toggle                                                                                                                     | packages/forge/src/shell/loupe/pixelsLens.ts:171 (measure)               |    10 |      0 |     1 | low      |
| D20 | Pixels capture reinitializes a story whose current state is null instead of capturing that null state                                                                                                  | packages/forge/src/shell/loupe/capturePayload.ts:104 (capturePayload)    |    11 |      0 |     2 | medium   |
| D21 | A transparent overlay can hide visible text from Live color readouts                                                                                                                                   | packages/forge/src/shell/loupe/loupe.css:73 (color probe selector)       |    11 |      0 |     1 | medium   |
| D22 | Pixel grid and capture use different spacing for fractional screenshot bounds                                                                                                                          | packages/forge/src/shell/loupe/pixelsLens.ts:65 (paint)                  |    12 |      0 |     1 | low      |
