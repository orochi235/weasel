# labkit.clock.transport: saturation

Repeated blind reviews of the area `labkit.clock.transport` (10 files, 625 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.12. `skulkr ledger report labkit.clock.transport` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |        9 |   7 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $0.19 |    $0.02 |     1.6 |
|   3 | codex  |        9 |   5 |       14 |   8 |   6 |       17.6 |    3.6 |    22.9% | $0.21 |    $0.03 |     1.8 |
|   4 | codex  |       11 |   1 |       15 |   3 |   8 |       15.4 |    0.4 |     3.5% | $0.19 |    $0.04 |     1.7 |
|   5 | codex  |       12 |   2 |       17 |   4 |   4 |       18.6 |    1.6 |     6.2% | $0.28 |    $0.05 |     2.1 |
|   6 | codex  |        7 |   6 |       23 |  10 |   4 |       33.4 |   10.4 |    17.2% | $0.48 |    $0.06 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        7 |          – |      – |        – |       – |
| all sources | Chao2     |        34 |       38 |        6.0 |   27.7 |    21.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                                                             | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A held clock that is not seekable replays its whole run from the start on every frame, so ClockFrames over a long run takes quadratic time            | packages/labkit/src/clock/runTo.ts:8 (runTo), called from HeldClock.tsx:31 (holdAt)                               |     – |     0 | low      |
| D2  | A held clock keeps the first mix factory it was given, so ClockFrames and HeldClock keep showing the old mix after the spec's mix changes             | packages/labkit/src/clock/HeldClock.tsx:41 (sameDeclaration), :56 (useDeclared)                                   |     2 |     5 | medium   |
| D3  | Advancing a held clock can invoke frame callbacks during React rendering.                                                                             | packages/labkit/src/clock/HeldClock.tsx (createHeldKeeper, HeldClock); packages/labkit/src/clock/runTo.ts (runTo) |     1 |     2 | medium   |
| D4  | Rendering a new held time mutates the clock still used by the committed tree.                                                                         | packages/labkit/src/clock/HeldClock.tsx:119 (HeldClock)                                                           |     2 |     4 | medium   |
| D5  | Changing a held mix's history window leaves its previous seek limit in effect.                                                                        | packages/labkit/src/clock/HeldClock.tsx:96 (sameDeclaration)                                                      |     2 |     4 | medium   |
| D6  | A decimal pass boundary can display the start of the next pass instead of the end of the previous pass.                                               | packages/labkit/src/clock/HeldClock.tsx:51 (endsPass)                                                             |     2 |     3 | low      |
| D7  | A frame listener that throws during synchronous stepping leaves the clock playing.                                                                    | packages/labkit/src/clock/runTo.ts:17 (runTo)                                                                     |     2 |     2 | low      |
| D8  | A tiny positive step can prevent the synchronous stepping loop from terminating.                                                                      | packages/labkit/src/clock/runTo.ts:19 (runTo)                                                                     |     2 |     4 | low      |
| D9  | Reverse playback on an unbounded clock cannot restart from zero.                                                                                      | packages/labkit/src/clock/transportControl.ts:42 (playedOut)                                                      |     2 |     1 | medium   |
| D10 | A pending replay timer can start playback after a manual change.                                                                                      | packages/labkit/src/clock/TrialTransport.tsx:51 (TrialTransport)                                                  |     2 |     3 | medium   |
| D11 | ClockFrames shows the previous pass at frames that begin a new pass.                                                                                  | packages/labkit/src/clock/HeldClock.tsx:160 (ClockFrames)                                                         |     3 |     3 | medium   |
| D12 | A held clock rerender can leave newly mounted frame listeners blank at the run's end.                                                                 | packages/labkit/src/clock/HeldClock.tsx:122 (HeldClock)                                                           |     3 |     3 | medium   |
| D13 | A shared transport can discard another transport's speed or direction change.                                                                         | packages/labkit/src/clock/transportControl.ts:65 (transportControl)                                               |     3 |     3 | medium   |
| D14 | During a paused-to-playing rate ramp, the transport offers Play while the clock is starting.                                                          | packages/labkit/src/clock/transportControl.ts:64 (transportControl)                                               |     3 |     2 | low      |
| D15 | Replay can restart a seekable mix partway through its run.                                                                                            | packages/labkit/src/clock/transportControl.ts:88 (transportControl)                                               |     3 |     1 | medium   |
| D16 | Play appears to restart a nonseekable run that opens at its end                                                                                       | packages/labkit/src/clock/transportControl.ts:83 (transportControl.play)                                          |     4 |     2 | low      |
| D17 | At a pass boundary, HeldClock displays a different frame depending on whether the clock is seekable.                                                  | packages/labkit/src/clock/HeldClock.tsx:67 (place)                                                                |     5 |     1 | medium   |
| D18 | Running a still forward can replace its declared resume speed with 1x.                                                                                | packages/labkit/src/clock/runTo.ts:16 (runTo)                                                                     |     5 |     1 | medium   |
| D19 | An infinite held time on a non-seekable looping clock makes runTo loop forever and block the thread                                                   | packages/labkit/src/clock/runTo.ts:14 (runTo)                                                                     |     – |     0 | high     |
| D20 | toggle uses the playing value captured when the control was made, so two toggles before a rerender repeat play or pause instead of undoing each other | packages/labkit/src/clock/transportControl.ts:86 (toggle)                                                         |     – |     0 | medium   |
| D21 | A HeldClock held at the time its clock opens never fires a frame, so useClockFrame inside it never runs                                               | packages/labkit/src/clock/HeldClock.tsx:24 (holdAt), :73 (HeldClock effect)                                       |     – |     0 | medium   |
| D22 | Play does nothing for an endless looping clock played backward to its start                                                                           | packages/labkit/src/clock/transportControl.ts:46 (playedOut), :78 (play)                                          |     – |     0 | medium   |
| D23 | A held clock that is not seekable and has no step warns once per frame and once per re-render instead of once                                         | packages/labkit/src/clock/HeldClock.tsx:31 (holdAt)                                                               |     – |     0 | low      |
| D24 | A held clock that is not seekable and opens past 0 stays at its opening time instead of moving to `at` for every earlier frame                        | packages/labkit/src/clock/runTo.ts:13 (runTo), packages/labkit/src/clock/HeldClock.tsx:30 (holdAt)                |     – |     0 | low      |
| D25 | <HeldClock> opens a whole new clock and mix every time `at` changes, instead of seeking the existing clock                                            | packages/labkit/src/clock/HeldClock.tsx:68 (HeldClock)                                                            |     – |     0 | low      |
| D26 | The scrub bar and End reach past the shorter last pass of a fractional loop count                                                                     | packages/labkit/src/clock/transportControl.ts:68 (transportControl length / seek)                                 |     – |     0 | low      |
| D27 | Play on a played-out seekable clock restarts at 0 instead of its declared start, while a non-seekable one restarts at start                           | packages/labkit/src/clock/transportControl.ts:79 (play)                                                           |     – |     0 | low      |
| D28 | ClockFrames with passes="all" on a loop: true spec walks frames forever and never stops                                                               | packages/labkit/src/clock/HeldClock.tsx:101 (ClockFrames)                                                         |     – |     0 | low      |
| D29 | A HeldClock held at a pass boundary of a looping clock shows the next pass's start instead of the current pass's end                                  | packages/labkit/src/clock/HeldClock.tsx:29 (holdAt)                                                               |     – |     0 | low      |
| D30 | The transport playhead is computed as phase * duration rather than the clock's shown time, so seeking to it can land an ulp away                      | packages/labkit/src/clock/transportControl.ts:69 (transportControl, playhead)                                     |     – |     0 | low      |
| D31 | Play on a reversed run with loop below 1 seeks to the wrong end because the transport counts passes differently from the clock                        | packages/labkit/src/clock/transportControl.ts:37 (spanOf)                                                         |     – |     0 | medium   |
| D32 | A trial that declares no clock resolves to another trial's clock or the lab's clock and hands that to its contents                                    | packages/labkit/src/clock/hooks.ts:43 (useTrialClockHandle / resolve)                                             |     – |     0 | medium   |
| D33 | Play in the forward direction can restart a completed run backward                                                                                    | packages/labkit/src/clock/transportControl.ts:80 (transportControl)                                               |     6 |     1 | medium   |
| D34 | Held mix reads retain every stepped subject for the lifetime of the source                                                                            | packages/labkit/src/clock/heldMix.ts:91 (heldMixRun)                                                              |     6 |     1 | medium   |
| D35 | Held mix projection throws for a clock-compatible wrapper around a blits mix                                                                          | packages/labkit/src/clock/heldMix.ts:21 (readable)                                                                |     6 |     1 | medium   |
| D36 | ClockFrames labels unreachable times as distinct held frames                                                                                          | packages/labkit/src/clock/HeldClock.tsx:244 (ClockFrames)                                                         |     6 |     1 | low      |
| D37 | Delayed replay overrides a ramp that is starting away from an endpoint                                                                                | packages/labkit/src/clock/TrialTransport.tsx:55 (TrialTransport)                                                  |     6 |     1 | medium   |
| D38 | Disabling clock hooks still adds listeners to the lab registry                                                                                        | packages/labkit/src/clock/hooks.ts:44 (useTrialClockHandle)                                                       |     6 |     1 | low      |
