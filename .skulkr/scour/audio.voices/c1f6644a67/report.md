# audio.voices: saturation

Repeated blind reviews of the area `audio.voices` (12 files, 1398 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $1.15. `skulkr scour report audio.voices` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.32 |    $0.44 |     3.2 |
|   2 | claude |        3 |   1 |        4 |   2 |   2 |        4.5 |    0.5 |    11.1% | $0.94 |    $0.57 |     3.9 |
|   3 | claude |        3 |   2 |        6 |   4 |   1 |        8.0 |    2.0 |    35.6% | $0.99 |    $0.54 |     3.6 |
|   4 | claude |        2 |   0 |        6 |   3 |   2 |        7.7 |    1.7 |    18.9% | $0.82 |    $0.68 |     3.1 |
|   5 | claude |        4 |   1 |        7 |   3 |   2 |        8.8 |    1.8 |    15.0% | $1.20 |    $0.75 |     4.6 |
|   6 | codex  |        0 |   0 |        7 |   3 |   2 |        8.9 |    1.9 |    15.8% | $0.00 |    $0.75 |     0.0 |
|   7 | codex  |        1 |   0 |        7 |   3 |   1 |        8.3 |    1.3 |    16.9% | $0.14 |    $0.77 |     0.1 |
|   8 | codex  |       12 |   8 |       15 |   9 |   2 |       32.7 |   17.7 |    30.2% | $0.29 |    $0.38 |     2.0 |
|   9 | codex  |       13 |   3 |       18 |   7 |   5 |       22.4 |    4.4 |    14.5% | $0.26 |    $0.33 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |       16 |       18.3 |    2.3 |    15.3% |       – |
| all sources    | Chao2     |        20 |       20 |        9.0 |    7.7 |    13.9% |       – |
| claude × codex | Chapman   |         – |       18 |       21.7 |    3.7 |        – |       5 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                               | where                                                                                                                        | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | stop(), cancelKey() and stopAll() on a voice started inside the lookahead but not yet heard report onDone, where release() reports onDrop('stopped') | packages/audio/src/voices.ts:173 (voiceHandle.stop)                                                                          |     1 |      5 |     0 | medium   |
| D2  | catchUp() on a voice being torn down can steal an unrelated sounding voice                                                                           | packages/audio/src/voices.ts:174 (voiceHandle.stop)                                                                          |     3 |      1 |     2 | medium   |
| D3  | A voice pan past float32's range throws during launch and leaks a voice chain still wired to the bus                                                 | packages/audio/src/voiceChains.ts:46 (createChainPool.take), packages/audio/src/voices.ts:270 (launch)                       |     – |      0 |     0 | low      |
| D4  | createNoiseKernel/renderNoise index past the table when random returns 1 or a negative, writing NaN                                                  | packages/audio/src/voiceKernel.ts:186 (createNoiseKernel)                                                                    |     – |      0 |     0 | low      |
| D5  | The 'quietest' steal policy never sees a fading or releasing voice's level fall, so it ranks voices by a stale gain                                  | packages/audio/src/voices.ts:184 (voiceHandle.setGain), packages/audio/src/voices.ts:173 (stop fade path)                    |     3 |      1 |     2 | medium   |
| D6  | A worklet voice that ended before the scheduler reached it still takes a pool slot and can steal a live voice                                        | packages/audio/src/voices.ts:128 (startVoice), packages/audio/src/worklet/workletVoices.ts:36 (workletSource onended setter) |     1 |      2 |     2 | medium   |
| D7  | A voice whose start throws has already stolen a sounding voice                                                                                       | packages/audio/src/voices.ts:133 (startVoice)                                                                                |     2 |      3 |     1 | medium   |
| D8  | A worklet voice's second stop(fadeMs) with a longer fade cuts the voice at a nonzero level, where a node voice takes the later stop                  | packages/audio/src/worklet/voiceMixer.ts:91 (receive, stop branch)                                                           |     1 |      2 |     3 | medium   |
| D9  | A node voice holds a connected gain/panner chain from play() until it starts, so these chains are not counted against the voice limit                | packages/audio/src/voices.ts:318 (createVoices.launch)                                                                       |     5 |      1 |     0 | low      |
| D10 | A future voice can steal a currently sounding voice before the future voice is due to play.                                                          | packages/audio/src/voices.ts:123 (startVoice)                                                                                |     8 |      0 |     1 | medium   |
| D11 | Worklet polyphony can exceed the configured bus limit during a stall.                                                                                | packages/audio/src/worklet/workletVoices.ts:108 (createWorkletVoices.starter.book)                                           |     8 |      0 |     2 | medium   |
| D12 | Offline rendering can truncate a note whose end falls between samples.                                                                               | packages/audio/src/voiceKernel.ts:199 (renderWhole)                                                                          |     8 |      0 |     2 | low      |
| D13 | A zero sample rate produces NaN noise samples.                                                                                                       | packages/audio/src/voiceKernel.ts:182 (createNoiseKernel)                                                                    |     8 |      0 |     1 | low      |
| D14 | Extreme finite glide endpoints can introduce NaN into a bus.                                                                                         | packages/audio/src/voiceKernel.ts:139 (createNoteKernel)                                                                     |     8 |      0 |     2 | low      |
| D15 | Changing a pool's options after creation can make voice acquisition throw.                                                                           | packages/audio/src/voicePool.ts:84 (createVoicePool.acquire)                                                                 |     8 |      0 |     2 | low      |
| D16 | The lateness callback documentation omits the worklet fallback.                                                                                      | packages/audio/src/types.ts:208 (AudioEngineOptions.onLate)                                                                  |     8 |      0 |     1 | low      |
| D17 | Worklet playback rejects otherwise valid patches with function-valued metadata.                                                                      | packages/audio/src/worklet/workletVoices.ts:108 (createWorkletVoices.starter.book)                                           |     8 |      0 |     2 | medium   |
| D18 | Catch-up loses the cancellation handle for the scheduled start.                                                                                      | packages/audio/src/voices.ts:330 (createVoices.begin)                                                                        |     9 |      0 |     1 | low      |
| D19 | Mutating a reused filter patch can change or poison an existing kernel.                                                                              | packages/audio/src/voiceKernel.ts:75 (filterStage)                                                                           |     9 |      0 |     1 | low      |
| D20 | The documented onDrop contract incorrectly makes the callback depend on whether a source was built.                                                  | packages/audio/src/types.ts:28 (PlayOptions.onDrop)                                                                          |     9 |      0 |     1 | low      |
