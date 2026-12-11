# audio.testing: saturation

Repeated blind reviews of the area `audio.testing` (14 files, 1025 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.18. `skulkr scour report audio.testing` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.21 |    $0.18 |     0.1 |
|   3 | codex  |        1 |   1 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.14 |    $0.17 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        3 |        5.0 |    2.0 |    66.7% |       – |
| all sources | Chao2     |         3 |        3 |        3.0 |    2.0 |    66.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                         | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | The fake context's _advance keeps incrementing currentTime and dispatching due source endings while the context is suspended                | packages/audio/src/testing/fakeAudioContext.ts:172 (_advance) |     1 |     1 | low      |
| D2  | A Hann window of size two zeroes both samples, so the spectrum helper reports zero power for any input at the smallest accepted window size | packages/audio/src/testing/spectrum.ts:44                     |     2 |     1 | low      |
| D3  | An exception in the first-quantum worklet callback skips resume and disposal, leaving offline rendering suspended                           | packages/audio/src/testing/renderEngine.ts:75                 |     3 |     1 | low      |
