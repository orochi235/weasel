# audio.inserts: saturation

Repeated blind reviews of the area `audio.inserts` (15 files, 1334 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D14 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.27. `skulkr scour report audio.inserts` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.24 |    $0.41 |     3.4 |
|   2 | claude |        4 |   0 |        5 |   3 |   2 |        6.1 |    1.1 |    18.4% | $0.89 |    $0.43 |     3.2 |
|   3 | claude |        2 |   0 |        5 |   2 |   2 |        5.7 |    0.7 |    11.1% | $0.85 |    $0.60 |     3.1 |
|   4 | claude |        1 |   0 |        5 |   1 |   3 |        5.1 |    0.1 |     3.3% | $0.79 |    $0.75 |     2.7 |
|   5 | claude |        3 |   1 |        7 |   3 |   3 |        8.2 |    1.2 |    15.4% | $0.89 |    $0.67 |     3.6 |
|   6 | codex  |        0 |   0 |        7 |   3 |   3 |        8.3 |    1.3 |    16.5% | $0.00 |    $0.67 |     0.0 |
|   7 | codex  |        1 |   1 |        8 |   4 |   3 |       10.3 |    2.3 |    22.9% | $0.14 |    $0.60 |     0.2 |
|   8 | codex  |        6 |   6 |       14 |  10 |   3 |       28.6 |   14.6 |    46.1% | $0.32 |    $0.37 |     1.1 |
|   9 | codex  |       10 |   6 |       20 |  12 |   7 |       29.1 |    9.1 |    34.9% | $0.37 |    $0.27 |     1.5 |
|  10 | codex  |        6 |   2 |       22 |  14 |   3 |       51.4 |   29.4 |    37.1% | $0.33 |    $0.26 |     1.2 |
|  11 | codex  |        7 |   0 |       22 |  11 |   6 |       31.2 |    9.2 |    23.1% | $0.33 |    $0.28 |     1.2 |
|  12 | codex  |        7 |   1 |       23 |  12 |   4 |       39.5 |   16.5 |    22.6% | $0.34 |    $0.28 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       15 |       26.2 |   11.2 |    20.9% |       – |
| all sources    | Chao2     |        23 |       28 |       12.0 |  107.0 |    79.3% |       – |
| claude × codex | Chapman   |         – |       23 |      135.0 |  112.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                            | where                                                                                                 | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A throwing late-event callback runs outside the try block, dropping the rest of the batch and skipping the rearm while the scheduler still counts as running, so start() cannot restore the timer | packages/audio/src/scheduler.ts:95                                                                    |     2 |      2 |     0 | medium   |
| D2  | An engine created on an already suspended context starts with suspendedSince false, so the first resume never sets staleFloor and elapsed voices skip the backlog check                           | packages/audio/src/resumeWatch.ts:21                                                                  |     – |      0 |     0 | medium   |
| D3  | A finite value past float32's range passes every audio param check, then throws from the AudioParam after writeParam has already canceled the ramp in flight                                      | packages/audio/src/param.ts:20 (writeParam / checkParam / checkGain / checkFinite / checkRate)        |     – |      0 |     0 | medium   |
| D4  | setTempo called outside a step moves the already-booked step's end, unlike the in-onStep path                                                                                                     | packages/audio/src/patternPlayer.ts:285 (createPatternPlayer → setTempo)                              |     – |      0 |     0 | medium   |
| D5  | patternVoicePeaks leads each voice by lookahead only, but the slot is taken up to lookahead + tickInterval early, so the peak count is too low                                                    | packages/audio/src/patternLoad.ts:52 (patternVoicePeaks, lead)                                        |     – |      0 |     0 | low      |
| D6  | setEvents(events, length) called from beforeStep applies the new events to a step index computed with the old length                                                                              | packages/audio/src/patternPlayer.ts:220 (fire: step = count % length read before beforeStep)          |     2 |      2 |     0 | medium   |
| D7  | An insert effect whose nodes cannot be wired makes add throw while leaving the slot in order, so every later chain edit throws again                                                              | packages/audio/src/inserts.ts:130 (chain.add), packages/audio/src/insertSlot.ts:27 (buildSlot)        |     5 |      1 |     0 | medium   |
| D8  | patternVoicePeaks measures a fractional-step event's slot from the event's own time, but the slot is taken a lookahead before the event's step boundary, so it under-counts voices                | packages/audio/src/patternLoad.ts:62 (patternVoicePeaks, from: at - lead)                             |     – |      0 |     0 | medium   |
| D9  | checkSchedulerTiming accepts a pass interval not shorter than the lookahead, so every booked event is reached late                                                                                | packages/audio/src/scheduler.ts:63 (checkSchedulerTiming)                                             |     1 |      1 |     0 | medium   |
| D10 | patternVoicePeaks accepts a NaN or negative lookahead without validation and silently miscounts peaks                                                                                             | packages/audio/src/patternLoad.ts:44 (patternVoicePeaks)                                              |     1 |      4 |     0 | low      |
| D11 | createResumeWatch on an already-closed context arms gesture listeners that stay attached until dispose                                                                                            | packages/audio/src/resumeWatch.ts:39 (createResumeWatch)                                              |     1 |      2 |     0 | low      |
| D12 | A NaN insert index puts the effect at the front of the chain instead of being refused or clamped                                                                                                  | packages/audio/src/inserts.ts:117 (slot handle moveTo), packages/audio/src/inserts.ts:141 (chain.add) |     5 |      1 |     0 | low      |
| D13 | A throwing insert dispose hook on fade-out completion makes the insert pump skip its next call, stranding queued edits and leaving settlement waiters pending                                     | packages/audio/src/insertPump.ts:54 (via insertRoute.ts:74, insertSlot.ts:57)                         |     7 |      0 |     1 | low      |
| D14 | A throwing effect disposer in the chain's dispose prevents the rest of the chain from being retired                                                                                               | packages/audio/src/inserts.ts:173 (dispose)                                                           |     8 |      0 |     5 | medium   |
| D15 | clear stops removing the remaining effects if one effect's dispose callback throws                                                                                                                | packages/audio/src/inserts.ts:160 (clear)                                                             |     8 |      0 |     5 | medium   |
| D16 | Stopping a pattern from its detune callback leaves the newly started voices sounding                                                                                                              | packages/audio/src/patternPlayer.ts:146 (playStep)                                                    |     8 |      0 |     5 | medium   |
| D17 | patternVoicePeaks treats looping buffer hits as finite, so voice peak estimates are too low                                                                                                       | packages/audio/src/patternLoad.ts:49 (patternVoicePeaks)                                              |     8 |      0 |     5 | medium   |
| D18 | Moving an effect to an adjacent position crossfades the other effect out of the chain                                                                                                             | packages/audio/src/inserts.ts:120 (moveTo)                                                            |     8 |      0 |     1 | low      |
| D19 | settled resolves before a bypass crossfade completes                                                                                                                                              | packages/audio/src/inserts.ts:162 (createInsertChain)                                                 |     8 |      0 |     1 | low      |
| D20 | A disposed resume watch can reattach gesture listeners                                                                                                                                            | packages/audio/src/resumeWatch.ts:55 (onStateChange)                                                  |     9 |      0 |     1 | low      |
| D21 | Fresh effect wrappers around one node bypass exclusive insert ownership                                                                                                                           | packages/audio/src/inserts.ts:146 (add)                                                               |     9 |      0 |     3 | medium   |
| D22 | A tempo change during event booking can split the gate and step timing                                                                                                                            | packages/audio/src/patternPlayer.ts:250 (fire)                                                        |     9 |      0 |     2 | low      |
| D23 | Triangle glides cross an abrupt amplitude change at the harmonic cutoff                                                                                                                           | packages/audio/src/oscillator.ts:45 (triangle)                                                        |     9 |      0 |     1 | low      |
| D24 | A null timer handle prevents stop from canceling the scheduler pass                                                                                                                               | packages/audio/src/scheduler.ts:140 (stop)                                                            |     9 |      0 |     3 | low      |
| D25 | Disposing the engine in a scheduled callback still lets its due siblings run                                                                                                                      | packages/audio/src/scheduler.ts:106 (fireDue)                                                         |     9 |      0 |     1 | medium   |
| D26 | patternVoicePeaks charges worklet patterns for slots before their synth voices can occupy them, so the peak estimate is too high                                                                  | packages/audio/src/patternLoad.ts:56 (patternVoicePeaks)                                              |    10 |      0 |     1 | low      |
| D27 | A busy repeating pattern can keep the scheduler's flush running in an endless microtask loop                                                                                                      | packages/audio/src/scheduler.ts:127 (flush)                                                           |    10 |      0 |     1 | medium   |
| D28 | Resume gesture listeners can be blocked by handlers that stop event propagation, so audio stays locked after a user activation                                                                    | packages/audio/src/resumeWatch.ts:31 (arm)                                                            |    12 |      0 |     1 | medium   |
