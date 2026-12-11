# audio.engine: saturation

Repeated blind reviews of the area `audio.engine` (11 files, 1287 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.58. `skulkr scour report audio.engine` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $1.08 |        – |     2.9 |
|   2 | claude |        1 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.86 |    $1.94 |     2.8 |
|   3 | claude |        2 |   2 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.92 |    $0.95 |     3.0 |
|   4 | claude |        2 |   1 |        4 |   3 |   1 |        5.1 |    1.1 |    49.1% | $0.66 |    $0.88 |     2.1 |
|   5 | claude |        3 |   2 |        6 |   4 |   2 |        9.2 |    3.2 |    40.0% | $1.11 |    $0.77 |     3.5 |
|   6 | claude |        3 |   1 |        8 |   6 |   1 |       14.3 |    6.3 |    51.1% | $1.54 |    $0.77 |     5.3 |
|   7 | claude |        3 |   1 |        9 |   6 |   2 |       16.7 |    7.7 |    38.6% | $1.37 |    $0.84 |     4.0 |
|   8 | claude |        1 |   1 |       10 |   7 |   2 |       20.7 |   10.7 |    43.1% | $1.59 |    $0.91 |     5.6 |
|   9 | claude |        2 |   0 |       10 |   6 |   2 |       18.0 |    8.0 |    32.6% | $1.09 |    $1.02 |     3.4 |
|  10 | codex  |        0 |   0 |       10 |   6 |   2 |       18.1 |    8.1 |    32.9% | $0.00 |    $1.02 |     0.0 |
|  11 | codex  |        1 |   1 |       11 |   7 |   2 |       22.1 |   11.1 |    36.8% | $0.14 |    $0.94 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude         | Chao2     |        19 |       11 |       20.9 |    9.9 |    32.8% |       – |
| all sources    | Chao2     |        22 |       12 |       11.0 |   13.4 |    35.9% |       – |
| claude × codex | Chapman   |         – |       11 |       21.0 |   10.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                         | where                                                                                                  | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A freed sound's drop warns that the engine never loaded it                                                                                                                                     | packages/audio/src/createAudioEngine.ts:107 (bufferStarter.ready)                                      |     – |      0 |     0 | low      |
| D2  | resolveEnvelope passes NaN through despite promising every value in range                                                                                                                      | packages/audio/src/envelope.ts:24 (resolveEnvelope)                                                    |     6 |      2 |     0 | low      |
| D3  | A fade short enough to finish synchronously makes the insert pump overwrite the cancel of the next crossfade                                                                                   | packages/audio/src/insertPump.ts:52 (pump)                                                             |     2 |      3 |     0 | low      |
| D4  | A load in flight at dispose, or any load/decode/register after dispose, keeps its buffer though dispose promises to free every one                                                             | packages/audio/src/createAudioEngine.ts:280 (createAudioEngine: load/loadAll/decode/register, dispose) |     3 |      1 |     0 | medium   |
| D5  | A delay effect's time below one render quantum is silently raised to one quantum by the feedback loop                                                                                          | packages/audio/src/effects.ts:160 (createDelayEffect)                                                  |     3 |      4 |     0 | low      |
| D6  | Moving an insert later in the chain pulls every slot it passes out of the signal path instead of only the moved one                                                                            | packages/audio/src/insertPlan.ts:15 (nextStep)                                                         |     4 |      2 |     0 | medium   |
| D7  | biquadCoefficients clamps frequency into (0, Nyquist), so its coefficients at 0 Hz and at or above Nyquist disagree with what the node does                                                    | packages/audio/src/biquad.ts:30 (biquadCoefficients)                                                   |     5 |      1 |     0 | low      |
| D8  | envelopePoints with a negative gate returns points out of time order with a negative level, which envelopeLevel reports as 0                                                                   | packages/audio/src/envelope.ts:66 (envelopePoints)                                                     |     5 |      1 |     0 | low      |
| D9  | biquadCoefficients returns NaN coefficients for a non-finite frequency, Q or gain instead of throwing                                                                                          | packages/audio/src/biquad.ts:32 (biquadCoefficients)                                                   |     6 |      1 |     0 | low      |
| D10 | An insert whose splice-in throws wedges the whole chain: every later edit rethrows it, and add never hands back the slot                                                                       | packages/audio/src/insertPump.ts:35 (pump)                                                             |     7 |      1 |     0 | medium   |
| D11 | createAudioEngine silently runs an unknown synthVoices value as 'nodes' instead of rejecting it                                                                                                | packages/audio/src/createAudioEngine.ts:149 (engineSynth)                                              |     8 |      1 |     0 | low      |
| D12 | A throw from a caller-supplied node disposal hook during patch-graph cleanup aborts dispose with the engine already marked disposed, so the remaining cleanup never runs and cannot be retried | packages/audio/src/createAudioEngine.ts:322 (dispose)                                                  |    11 |      0 |     1 | low      |
