# lottie_1: saturation

Repeated blind reviews of the area `lottie_1` (9 files, 924 lines) at the frozen commit
`6190c203fe`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.18. `skulkr scour report lottie_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.34 |    $0.05 |     1.7 |
|   2 | codex  |        7 |   2 |        9 |   4 |   5 |        9.8 |    0.8 |     8.2% | $0.35 |    $0.08 |     1.8 |
|   3 | codex  |        8 |   1 |       10 |   3 |   2 |       11.5 |    1.5 |     8.2% | $0.30 |    $0.10 |     1.3 |
|   4 | codex  |        8 |   2 |       12 |   4 |   1 |       14.3 |    2.3 |    11.4% | $0.33 |    $0.11 |     1.4 |
|   5 | codex  |        9 |   2 |       14 |   5 |   1 |       18.0 |    4.0 |    11.7% | $0.30 |    $0.12 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        10 |       18 |        5.0 |    8.1 |    11.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                               | where                                                                                                   | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A layer's start time (`st`) shifts only a precomposition's children, not the layer's own keys or its time remap      | packages/lottie/src/read/layers.ts:70 (remapped), packages/lottie/src/read/layers.ts:155 (compOf)       |     – |     0 | high     |
| D2  | Union-of-key-times eases are taken by index, misaligned when a prop has two keys at one time                         | packages/lottie/src/read/geometry.ts:139 (builtOutline), packages/lottie/src/read/shapes.ts:72 (joined) |     – |     0 | low      |
| D3  | A precomposition layer's content is not clipped to the layer's `w`×`h`, and nothing warns                            | packages/lottie/src/read/layers.ts:111 (contentOf)                                                      |     – |     0 | low      |
| D4  | A rectangle whose size or radius keys pass through a zero corner radius jumps instead of morphing, and nothing warns | packages/lottie/src/read/geometry.ts:66 (rectTriples), :137 (builtOutline)                              |     – |     0 | medium   |
| D5  | Split position's X property cannot be constructed with the declared raw types                                        | packages/lottie/src/read/json.ts:34 (RawTransform.p)                                                    |     1 |     4 | low      |
| D6  | Built shapes silently lose independent per-axis easing                                                               | packages/lottie/src/read/geometry.ts:164 (builtOutline)                                                 |     1 |     4 | medium   |
| D7  | Combining staggered shape parameters turns hold keys into motion                                                     | packages/lottie/src/read/geometry.ts:162 (builtOutline)                                                 |     1 |     5 | medium   |
| D8  | A path that starts empty never appears when its later key draws it                                                   | packages/lottie/src/read/geometry.ts:181 (pathOutline)                                                  |     1 |     4 | medium   |
| D9  | Sampling an intermediate vector uses the first axis's easing for every axis                                          | packages/lottie/src/read/keys.ts:168 (valueAt)                                                          |     1 |     3 | medium   |
| D10 | A negatively stretched precomposition plays forward instead of reversed                                              | packages/lottie/src/read/layers.ts:54 (started)                                                         |     1 |     5 | medium   |
| D11 | A missing layer window endpoint creates a clip that cannot round-trip through JSON                                   | packages/lottie/src/read/layers.ts:43 (windowed)                                                        |     1 |     4 | medium   |
| D12 | Adding a third time-remap key turns hold keys into ramps                                                             | packages/lottie/src/read/layers.ts:75 (remapped)                                                        |     2 |     2 | medium   |
| D13 | A masked precomposition loses its viewport clip when its masks are skipped                                           | packages/lottie/src/read/layers.ts:109 (boxed)                                                          |     2 |     1 | low      |
| D14 | A JSON null throws before the importer can report a bad document                                                     | packages/lottie/src/read.ts:108 (readLottie)                                                            |     3 |     3 | low      |
| D15 | Time stretch on a precomposition makes its child layers appear before the precomposition's start time                | packages/lottie/src/read/layers.ts:56 (started)                                                         |     4 |     1 | medium   |
| D16 | A rectangle with animated size loses its fixed corner radius while growing                                           | packages/lottie/src/read/geometry.ts:167 (builtOutline)                                                 |     4 |     1 | medium   |
| D17 | A closed path and an open path can evade the incompatible-outline warning                                            | packages/lottie/src/read/geometry.ts:173 (warnUnmorphable)                                              |     5 |     1 | low      |
| D18 | A mask array without the optional mask flag is silently ignored                                                      | packages/lottie/src/read/layers.ts:145 (compOf)                                                         |     5 |     1 | medium   |
