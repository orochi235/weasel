# audio.score: saturation

Repeated blind reviews of the area `audio.score` (9 files, 1200 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D18 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report audio.score` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   1 |        4 |   4 |   0 |          – |      – |        – | $1.40 |    $0.35 |     3.6 |
|   2 | claude |        4 |   2 |        6 |   4 |   2 |        8.0 |    2.0 |    25.0% | $1.05 |    $0.41 |     3.5 |
|   3 | claude |        3 |   1 |        7 |   4 |   2 |        9.7 |    2.7 |    24.2% | $1.14 |    $0.51 |     3.9 |
|   4 | claude |        2 |   2 |        9 |   6 |   1 |       14.6 |    5.6 |    38.6% | $1.02 |    $0.51 |     3.7 |
|   5 | claude |        4 |   1 |       10 |   7 |   0 |       26.8 |   16.8 |    35.9% | $1.12 |    $0.57 |     3.6 |
|   6 | claude |        4 |   0 |       10 |   4 |   3 |       12.2 |    2.2 |    13.4% | $1.09 |    $0.68 |     3.5 |
|   7 | claude |        2 |   1 |       11 |   4 |   4 |       12.7 |    1.7 |    12.0% | $1.88 |    $0.79 |     5.0 |
|   8 | claude |        2 |   0 |       11 |   3 |   4 |       12.0 |    1.0 |     8.0% | $1.10 |    $0.89 |     3.8 |
|   9 | claude |        4 |   1 |       12 |   3 |   4 |       13.0 |    1.0 |     7.3% | $1.39 |    $0.93 |     4.6 |
|  10 | claude |        3 |   2 |       14 |   5 |   4 |       16.8 |    2.8 |    12.5% | $1.57 |    $0.91 |     3.9 |
|  11 | claude |        2 |   0 |       14 |   5 |   4 |       16.8 |    2.8 |    12.0% | $1.09 |    $0.99 |     3.8 |
|  12 | codex  |        1 |   0 |       14 |   5 |   3 |       17.8 |    3.8 |    12.2% | $0.22 |    $1.01 |     0.1 |
|  13 | codex  |        1 |   1 |       14 |   5 |   3 |       17.8 |    3.8 |    12.3% | $0.14 |    $1.02 |     0.1 |
|  14 | codex  |        8 |   7 |       21 |  12 |   3 |       43.3 |   22.3 |    26.3% | $0.29 |    $0.69 |     1.2 |
|  15 | codex  |        9 |   4 |       25 |  11 |   8 |       32.1 |    7.1 |    18.8% | $0.33 |    $0.59 |     1.4 |
|  16 | codex  |        7 |   1 |       26 |  11 |   4 |       40.2 |   14.2 |    17.5% | $0.37 |    $0.58 |     1.6 |
|  17 | codex  |        7 |   2 |       28 |  11 |   6 |       37.5 |    9.5 |    15.1% | $0.27 |    $0.55 |     1.0 |
|  18 | codex  |        8 |   1 |       29 |  10 |   8 |       34.9 |    5.9 |    12.0% | $0.30 |    $0.54 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       15 |       17.0 |    2.0 |     8.5% |       – |
| all sources    | Chao2     |        29 |       31 |       18.0 |   95.5 |    75.5% |       – |
| claude × codex | Chapman   |         – |       29 |      126.5 |   97.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                 | where                                                                                             | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | An in-flight decode stores its buffer in the sound cache after the engine's dispose has cleared it, so a disposed engine can hold newly cached buffers | packages/audio/src/soundCache.ts:62                                                               |     1 |      5 |     0 | medium   |
| D2  | Partials whose gains sum past the double range normalize to 0, so a note with large gains is silent                                                    | packages/audio/src/synthVoice.ts:107 (resolvePartials)                                            |     – |      0 |     0 | low      |
| D3  | load called after dispose still fetches and decodes                                                                                                    | packages/audio/src/soundCache.ts:52 (load), packages/audio/src/createAudioEngine.ts:316 (dispose) |     – |      0 |     0 | low      |
| D4  | A stream rate that passes checkRate still makes the element's playbackRate setter throw a non-RangeError                                               | packages/audio/src/streamStarter.ts:91 (createStreamStarters.starter / retune)                    |     1 |      2 |     0 | low      |
| D5  | checkScoreMood lets a missing axis through, so every bar's notes throw                                                                                 | packages/audio/src/scoreMood.ts:59 (checkScoreMood)                                               |     1 |      4 |     0 | low      |
| D6  | checkListener accepts a negative refDistance or rolloffFactor, which silences a source at the listener or drops its gain to 0 abruptly                 | packages/audio/src/spatialize.ts:28 (checkListener)                                               |     1 |      5 |     0 | low      |
| D7  | A worker error re-arms every pending timer for its full delay instead of the time remaining                                                            | packages/audio/src/tickTimer.ts:94 (createTickTimer, worker 'error' listener)                     |     2 |      2 |     1 | low      |
| D8  | A filter with no frequency passes checkShaping, then throws in voiceFilter when the note comes due                                                     | packages/audio/src/synthVoice.ts:125 (checkShaping) → synthVoice.ts:195 (voiceFilter)             |     2 |      1 |     0 | low      |
| D9  | Brown noise is flat below about 150 Hz instead of falling at -6 dB/octave down to a few Hz                                                             | packages/audio/src/synthVoice.ts:46 (noiseSamples)                                                |     3 |      4 |     0 | low      |
| D10 | checkListener accepts a negative maxDistance, so spatialize cliffs or inverts gain                                                                     | packages/audio/src/spatialize.ts:28 (checkListener)                                               |     4 |      2 |     0 | low      |
| D11 | Linear rolloff with rolloffFactor above 1 reaches 0 gain before maxDistance, unlike the PannerNode model its doc names                                 | packages/audio/src/spatialize.ts:79 (spatialize)                                                  |     4 |      5 |     0 | low      |
| D12 | A media element paused outside the engine leaves its stream voice marked playing forever                                                               | packages/audio/src/streamStarter.ts:51 (mediaSource listeners)                                    |     5 |      1 |     0 | low      |
| D13 | createScore does not validate its bar options, so a NaN gain or tonic fails on every step at play time instead of at the call                          | packages/audio/src/score.ts:56 (createScore), packages/audio/src/scoreBar.ts:79 (scoreBar)        |     7 |      2 |     0 | medium   |
| D14 | A score keeps the caller's mood object by reference, so editing that object later bypasses checkScoreMood and changes the state the score reports      | packages/audio/src/score.ts:105 (createScore setMood), score.ts:57, score.ts:65 (stateAt)         |     9 |      1 |     0 | low      |
| D15 | A mood set after start(when) but before bar 0 is booked never reaches bar 0                                                                            | packages/audio/src/score.ts:91 (createScore, beforeStep)                                          |    10 |      1 |     0 | low      |
| D16 | stream of a consumer's element overrides that element's own loop setting                                                                               | packages/audio/src/streamStarter.ts:90 (createStreamStarters.starter)                             |    10 |      1 |     0 | low      |
| D17 | A failed batch load leaves its siblings' decoded buffers cached with no handles returned to the caller                                                 | packages/audio/src/soundCache.ts:77                                                               |    13 |      0 |     2 | medium   |
| D18 | The score reports its live mood object, so editing a reported mood rewrites the score's target mood                                                    | packages/audio/src/score.ts:69 (createScore)                                                      |    14 |      0 |     5 | medium   |
| D19 | Editing a reported bar object can suppress future bar updates                                                                                          | packages/audio/src/score.ts:118 (createScore)                                                     |    14 |      0 |     2 | medium   |
| D20 | High tension resolves to a fifth layer that the score never plays                                                                                      | packages/audio/src/scoreMood.ts:141 (resolveScoreMood)                                            |    14 |      0 |     5 | low      |
| D21 | Stopped streams remain reachable through retained media elements                                                                                       | packages/audio/src/streamStarter.ts:127 (restream)                                                |    14 |      0 |     4 | medium   |
| D22 | A media element that was streamed before cannot be moved to a fresh audio context                                                                      | packages/audio/src/streamStarter.ts:94 (createStreamStarters)                                     |    14 |      0 |     1 | medium   |
| D23 | Reusing and editing a note options object can make an already booked glide throw                                                                       | packages/audio/src/synthStarters.ts:118 (createSynthStarters)                                     |    14 |      0 |     5 | medium   |
| D24 | Bars share one pluck envelope object, so editing a returned one affects independent score bars                                                         | packages/audio/src/scoreBar.ts:94 (scoreBar)                                                      |    14 |      0 |     5 | medium   |
| D25 | Editing an entry in the exported cue catalog changes engine-wide cue recognition                                                                       | packages/audio/src/scoreMood.ts:24 (SCORE_CUES)                                                   |    15 |      0 |     2 | low      |
| D26 | A queued ended event from the previous playback can stop a replacement stream on the same media element                                                | packages/audio/src/streamStarter.ts:55 (mediaSource)                                              |    15 |      0 |     1 | medium   |
| D27 | A noise patch edited after the call can reach the starter with shaping that was never validated                                                        | packages/audio/src/synthStarters.ts:134 (createSynthStarters)                                     |    15 |      0 |     1 | medium   |
| D28 | Worker timers add worker startup and dispatch latency to the requested delay                                                                           | packages/audio/src/tickTimer.ts:18 (WORKER_SOURCE)                                                |    15 |      0 |     2 | medium   |
| D29 | Matching the noise loop endpoints injects a slow ramp into white noise                                                                                 | packages/audio/src/synthVoice.ts:52 (noiseSamples)                                                |    16 |      0 |     2 | low      |
| D30 | Stream options accept CORS configuration on a path that discards it                                                                                    | packages/audio/src/streamStarter.ts:81 (createStreamStarters)                                     |    17 |      0 |     1 | low      |
| D31 | Early release removes the active envelope ramp                                                                                                         | packages/audio/src/synthVoice.ts:183 (envelopeOnParam)                                            |    17 |      0 |     2 | medium   |
| D32 | A stalled sustained score can go silent until the next bar                                                                                             | packages/audio/src/score.ts:87 (createScore)                                                      |    18 |      0 |     1 | medium   |
