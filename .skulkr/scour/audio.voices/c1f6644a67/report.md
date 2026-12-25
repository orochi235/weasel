# audio.voices: saturation

Repeated blind reviews of the area `audio.voices` (14 files, 1398 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D23 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.12. `skulkr scour report audio.voices` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   1 |        3 |   3 |   0 |          – |      – |        – | $1.32 |    $0.44 |     3.2 |
|   2 | claude |        3 |   0 |        4 |   2 |   2 |        4.5 |    0.5 |    11.1% | $0.94 |    $0.57 |     3.9 |
|   3 | claude |        3 |   0 |        6 |   4 |   1 |        8.0 |    2.0 |    35.6% | $0.99 |    $0.54 |     3.6 |
|   4 | claude |        2 |   0 |        6 |   3 |   2 |        7.7 |    1.7 |    18.9% | $0.82 |    $0.68 |     3.1 |
|   5 | claude |        4 |   1 |        7 |   3 |   2 |        8.8 |    1.8 |    15.0% | $1.20 |    $0.75 |     4.6 |
|   6 | codex  |        0 |   0 |        7 |   3 |   2 |        8.9 |    1.9 |    15.8% | $0.00 |    $0.75 |     0.0 |
|   7 | codex  |        1 |   0 |        7 |   3 |   1 |        8.3 |    1.3 |    16.9% | $0.14 |    $0.77 |     0.1 |
|   8 | codex  |       12 |   8 |       15 |   9 |   2 |       32.7 |   17.7 |    30.2% | $0.29 |    $0.38 |     2.0 |
|   9 | codex  |       13 |   3 |       18 |   7 |   5 |       22.4 |    4.4 |    14.5% | $0.26 |    $0.33 |     2.2 |
|  10 | codex  |        9 |   9 |       27 |  16 |   5 |       50.0 |   23.0 |    29.9% | $0.42 |    $0.24 |     2.0 |
|  11 | codex  |       10 |   5 |       32 |  16 |  10 |       43.6 |   11.6 |    23.7% | $0.39 |    $0.21 |     1.7 |
|  12 | codex  |        9 |   4 |       36 |  17 |  10 |       49.2 |   13.2 |    21.9% | $0.37 |    $0.20 |     1.7 |
|  13 | codex  |        6 |   2 |       38 |  18 |   9 |       54.6 |   16.6 |    21.9% | $0.37 |    $0.20 |     1.8 |
|  14 | codex  |       11 |   4 |       42 |  19 |  11 |       57.2 |   15.2 |    20.1% | $0.35 |    $0.19 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       24 |       33.6 |    9.6 |    20.9% |       – |
| all sources    | Chao2     |        25 |       44 |       14.0 |   19.2 |    18.8% |       – |
| claude × codex | Chapman   |         – |       42 |       53.7 |   11.7 |        – |       5 |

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
| D21 | A second future node booking can cut a sounding voice too early                                                                                      | packages/audio/src/voiceSlots.ts:31 (stealFrom)                                                                              |    10 |      0 |     1 | medium   |
| D22 | An immediate play can steal a future reservation even when both voices fit                                                                           | packages/audio/src/voices.ts:264 (bookVoice)                                                                                 |    10 |      0 |     3 | medium   |
| D23 | Fading a stolen voice can undo its scheduled cutoff                                                                                                  | packages/audio/src/voices.ts:168 (voiceHandle.stop)                                                                          |    10 |      0 |     5 | medium   |
| D24 | Releasing a stolen node note can undo its scheduled cutoff                                                                                           | packages/audio/src/voices.ts:191 (voiceHandle.release)                                                                       |    10 |      0 |     2 | medium   |
| D25 | A failed immediate worklet booking can stop a healthy voice                                                                                          | packages/audio/src/voices.ts:264 (bookVoice)                                                                                 |    10 |      0 |     2 | medium   |
| D26 | A zero-length worklet note can evict a sounding voice                                                                                                | packages/audio/src/voices.ts:264 (bookVoice)                                                                                 |    10 |      0 |     4 | medium   |
| D27 | A stolen node synth can report completion later than its natural end                                                                                 | packages/audio/src/voiceSlots.ts:36 (stealFrom)                                                                              |    10 |      0 |     2 | medium   |
| D28 | A negative gain can make a loud voice the quietest steal victim                                                                                      | packages/audio/src/voiceSlots.ts:4 (stealGain)                                                                               |    10 |      0 |     2 | low      |
| D29 | Same-time worklet steals can report onDone for a voice that rendered no samples                                                                      | packages/audio/src/worklet/voiceGuard.ts:108 (createVoiceGuard.begin)                                                        |    10 |      0 |     3 | medium   |
| D30 | Canceling a replacement voice leaves the voice it was to steal still scheduled to stop                                                               | packages/audio/src/voiceSlots.ts:28 (stealFrom)                                                                              |    11 |      0 |     4 | medium   |
| D31 | Closely spaced future notes are discarded before they get their turn to play                                                                         | packages/audio/src/voiceSlots.ts:29 (stealFrom)                                                                              |    11 |      0 |     2 | medium   |
| D32 | Fading a short sample can overstate how long it occupies its voice slot                                                                              | packages/audio/src/voices.ts:168 (voiceHandle)                                                                               |    11 |      0 |     1 | medium   |
| D33 | A note ending exactly at a block boundary reports that it is still alive                                                                             | packages/audio/src/voiceKernel.ts:104 (createKernel)                                                                         |    11 |      0 |     3 | low      |
| D34 | A later play with a past timestamp is treated as the oldest voice when choosing a steal victim                                                       | packages/audio/src/voiceSlots.ts:19 (recordOf)                                                                               |    11 |      0 |     1 | medium   |
| D35 | A late steal acknowledgment erases an existing fade deadline                                                                                         | packages/audio/src/voiceSlots.ts:65 (readmitSlot)                                                                            |    12 |      0 |     2 | medium   |
| D36 | Retuned noise aliases when the loop is played faster                                                                                                 | packages/audio/src/voiceKernel.ts:212 (createNoiseKernel)                                                                    |    12 |      0 |     1 | low      |
| D37 | A gain ramp on a future voice depends on whether its output has already been allocated                                                               | packages/audio/src/voices.ts:191 (voiceHandle)                                                                               |    12 |      0 |     1 | medium   |
| D38 | A finite pre-roll time drops buffer playback but plays a synth note immediately                                                                      | packages/audio/src/voices.ts:235 (checkWhen)                                                                                 |    12 |      0 |     1 | medium   |
| D39 | An empty synth note steals a sounding voice on the main thread                                                                                       | packages/audio/src/voices.ts:266 (bookVoice)                                                                                 |    13 |      0 |     1 | medium   |
| D40 | A finite node voice that will end before a booking starts can still occupy its slot                                                                  | packages/audio/src/voiceSlots.ts:47 (claimSlot)                                                                              |    13 |      0 |     1 | medium   |
| D41 | Stopping a pending worklet voice leaves its scheduler closure on the handle                                                                          | packages/audio/src/voices.ts:63 (teardownVoice)                                                                              |    14 |      0 |     1 | low      |
| D42 | A canceled future worklet booking retains its entry while the context is suspended                                                                   | packages/audio/src/worklet/workletVoices.ts:154 (starter)                                                                    |    14 |      0 |     1 | low      |
| D43 | A worklet bus can stay silent after a processor error while accepting new voices                                                                     | packages/audio/src/worklet/workletVoices.ts:110 (ensureBus)                                                                  |    14 |      0 |     1 | medium   |
| D44 | Worklet steals can cut the voice that is about to end naturally                                                                                      | packages/audio/src/voices.ts:145 (startVoice)                                                                                |    14 |      0 |     1 | medium   |
