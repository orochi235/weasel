# forge.shell.loupe.lenses: saturation

Repeated blind reviews of the area `forge.shell.loupe.lenses` (8 files, 896 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.44. `skulkr scour report forge.shell.loupe.lenses` rewrites this file from the ledger.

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
|   7 | codex  |        2 |   2 |        8 |   6 |   0 |       20.9 |   12.9 |    40.2% | $0.14 |    $0.57 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        3 |        3.3 |    0.3 |    25.0% |       – |
| claude         | Chao2     |         6 |        6 |       11.0 |    5.0 |    29.4% |       – |
| all sources    | Chao2     |         8 |        9 |        7.0 |   11.0 |    55.0% |       – |
| claude × codex | Chapman   |         – |        8 |       20.0 |   12.0 |        – |       0 |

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
