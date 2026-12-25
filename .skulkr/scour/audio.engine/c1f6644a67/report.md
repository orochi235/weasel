# audio.engine: saturation

Repeated blind reviews of the area `audio.engine` (11 files, 1287 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D14 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.14. `skulkr scour report audio.engine` rewrites this file from the ledger.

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
|  12 | codex  |        7 |   7 |       18 |  14 |   2 |       62.9 |   44.9 |    54.6% | $0.28 |    $0.59 |     0.9 |
|  13 | codex  |       10 |   5 |       23 |  14 |   7 |       35.9 |   12.9 |    36.9% | $0.36 |    $0.48 |     1.5 |
|  14 | codex  |        7 |   2 |       25 |  14 |   6 |       40.2 |   15.2 |    31.3% | $0.30 |    $0.45 |     1.0 |
|  15 | codex  |       10 |   3 |       28 |  16 |   3 |       67.8 |   39.8 |    30.0% | $0.31 |    $0.41 |     1.1 |
|  16 | codex  |        9 |   2 |       30 |  18 |   2 |      105.9 |   75.9 |    29.1% | $0.30 |    $0.40 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       19 |       63.0 |   44.0 |    24.4% |       – |
| all sources    | Chao2     |        27 |       31 |       16.0 |  199.0 |    86.5% |       – |
| claude × codex | Chapman   |         – |       30 |      230.0 |  200.0 |        – |       0 |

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
| D13 | RMS reads silence for low-level signals that are exactly on the positive side of zero                                                                                                          | packages/audio/src/analyser.ts:68 (level)                                                              |    12 |      0 |     3 | medium   |
| D14 | Muting a bus during a fade to zero leaves it audible until the fade finishes                                                                                                                   | packages/audio/src/buses.ts:119 (apply)                                                                |    12 |      0 |     5 | medium   |
| D15 | Response coefficients shift high cutoffs that are still below Nyquist                                                                                                                          | packages/audio/src/biquad.ts:65 (biquadCoefficients)                                                   |    12 |      0 |     4 | low      |
| D16 | Changing the caller's bus array after creation changes the default for graphs alone                                                                                                            | packages/audio/src/createAudioEngine.ts:329 (graph)                                                    |    12 |      0 |     5 | medium   |
| D17 | One throwing insert cleanup skips all subsequent buses during disposal                                                                                                                         | packages/audio/src/buses.ts:142 (dispose)                                                              |    12 |      0 |     4 | medium   |
| D18 | Existing insert settlement promises can hang after disposal                                                                                                                                    | packages/audio/src/insertPump.ts:72 (stop)                                                             |    12 |      0 |     3 | medium   |
| D19 | Reordering two inserts can bypass the effect the caller never moved                                                                                                                            | packages/audio/src/insertPlan.ts:35 (nextStep)                                                         |    12 |      0 |     4 | medium   |
| D20 | Scheduled callbacks can fire after disposal or cancellation in the same lookahead pass                                                                                                         | packages/audio/src/createAudioEngine.ts:303 (schedule)                                                 |    13 |      0 |     1 | medium   |
| D21 | A throwing graph disposal hook leaves the disposed graph tracked by the engine                                                                                                                 | packages/audio/src/createAudioEngine.ts:188 (patchGraphs)                                              |    13 |      0 |     1 | medium   |
| D22 | Disposing a delay disconnects consumer wiring on the exposed node                                                                                                                              | packages/audio/src/effects.ts:178 (createDelayEffect)                                                  |    13 |      0 |     1 | low      |
| D23 | Zero-Q notch coefficients leave signal that the native filter removes                                                                                                                          | packages/audio/src/biquad.ts:69 (biquadCoefficients)                                                   |    13 |      0 |     1 | low      |
| D24 | A zero-release envelope returns a nonzero level at its end time                                                                                                                                | packages/audio/src/envelope.ts:49 (envelopeLevel)                                                      |    13 |      0 |     4 | low      |
| D25 | An invalid fade option makes createBusGraph throw after the master is connected, leaving the connected master behind                                                                           | packages/audio/src/buses.ts:85 (createBusGraph)                                                        |    14 |      0 |     1 | low      |
| D26 | Disposing an analyser leaves it connected to outputs the consumer wired through its public node                                                                                                | packages/audio/src/analyser.ts:103 (dispose)                                                           |    14 |      0 |     1 | low      |
| D27 | Constructing an engine on a closed context starts a scheduler with no possible audio output                                                                                                    | packages/audio/src/createAudioEngine.ts:251 (createAudioEngine)                                        |    15 |      0 |     1 | medium   |
| D28 | Reverb rejects decoded impulses recorded at a different sample rate                                                                                                                            | packages/audio/src/effects.ts:103 (createReverbEffect)                                                 |    15 |      0 |     1 | medium   |
| D29 | A canceled audio-clock wait leaves a custom timer armed when its handle is null                                                                                                                | packages/audio/src/audioTime.ts:42 (atAudioTime)                                                       |    15 |      0 |     1 | low      |
| D30 | Delay feedback just below unity passes the check but can round to unity and repeat indefinitely                                                                                                | packages/audio/src/effects.ts:134 (checkFeedback)                                                      |    16 |      0 |     1 | low      |
| D31 | Closing a running context leaves ramp completion waiting on wall time                                                                                                                          | packages/audio/src/audioTime.ts:62 (afterRamp)                                                         |    16 |      0 |     1 | low      |
