# labkit.clock.hooks: saturation

Repeated blind reviews of the area `labkit.clock.hooks` (6 files, 597 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.09. `skulkr scour report labkit.clock.hooks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       13 |  11 |       12 |  11 |   1 |       25.8 |   13.8 |    71.6% | $0.32 |    $0.03 |     2.5 |
|   3 | codex  |       13 |   5 |       17 |  10 |   6 |       22.6 |    5.6 |    25.0% | $0.22 |    $0.03 |     2.0 |
|   4 | codex  |       12 |   3 |       20 |  11 |   3 |       35.1 |   15.1 |    25.9% | $0.30 |    $0.04 |     2.1 |
|   5 | codex  |       15 |   2 |       22 |   9 |   4 |       30.1 |    8.1 |    14.4% | $0.29 |    $0.05 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       22 |       30.4 |    8.4 |    15.0% |       – |
| claude      | Chao2     |        27 |        0 |        0.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        33 |       22 |        5.0 |    9.8 |    17.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                                                                                  | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Transport shortcuts can select the wrong transport or intercept a key that the focused field should retain. | packages/labkit/src/clock/useTransportKeys.ts (useTransportKeyActions)                                                 |     1 |     5 | medium   |
| D2  | Rejected stored clock positions are reused after the fresh-open fallback.                                   | packages/labkit/src/clock/useLabClocks.ts:29 (useLabClocks), packages/labkit/src/clock/useTrialClockSetup.ts:41 (open) |     2 |     4 | medium   |
| D3  | Config changes to the mix factory or history window never reach the clock.                                  | packages/labkit/src/clock/trialClock.ts:28 (openingShape)                                                              |     2 |     4 | medium   |
| D4  | A valid replacement declaration can throw when applied to the outgoing handle.                              | packages/labkit/src/clock/useTrialClockSetup.ts:168 (useTrialClockSetup)                                               |     2 |     2 | medium   |
| D5  | Pausing a ramp from zero fails to mark the clock as manually controlled.                                    | packages/labkit/src/clock/useTransportControl.ts:29 (useTransportControl)                                              |     2 |     4 | low      |
| D6  | A new declared speed can leave a playing clock at a different rate.                                         | packages/labkit/src/clock/transportHold.ts:37 (transportHoldOf)                                                        |     2 |     3 | low      |
| D7  | One transport can undo another transport's speed selection before a render.                                 | packages/labkit/src/clock/useTransportControl.ts:25 (useTransportControl)                                              |     2 |     4 | medium   |
| D8  | Reopening for an opening-only change drops the live loop setting.                                           | packages/labkit/src/clock/useTrialClockSetup.ts:51 (reopen)                                                            |     2 |     2 | medium   |
| D9  | Reopening for an opening-only change forgets a position that is still waiting.                              | packages/labkit/src/clock/useTrialClockSetup.ts:50 (reopen)                                                            |     2 |     4 | medium   |
| D10 | A waiting trial position can be overwritten by another too-short span.                                      | packages/labkit/src/clock/useTrialClockSetup.ts:187 (useTrialClockSetup)                                               |     2 |     1 | medium   |
| D11 | Holding a toggle key repeatedly flips playback or direction.                                                | packages/labkit/src/clock/useTransportKeys.ts:101 (useTransportKeyActions)                                             |     2 |     2 | medium   |
| D12 | A changed opening rate leaves Reset using the old rate.                                                     | packages/labkit/src/clock/trialClock.ts:28 (openingShape)                                                              |     2 |     3 | medium   |
| D13 | Explicitly selecting the current speed fails to hold it against later declaration changes.                  | packages/labkit/src/clock/transportHold.ts:53 (transportHoldOf)                                                        |     3 |     1 | low      |
| D14 | A config edit can persist the outgoing clock's position in place of the replacement clock's position.       | packages/labkit/src/clock/useTrialClockSetup.ts:168 (useTrialClockSetup)                                               |     3 |     1 | medium   |
| D15 | StrictMode invokes the shared clock's mix factory twice on mount.                                           | packages/labkit/src/clock/useLabClocks.ts:23 (useLabClocks)                                                            |     3 |     1 | low      |
| D16 | The restored playhead stays pinned after its saved position becomes reachable.                              | packages/labkit/src/clock/useLabClocks.ts:35 (useLabClocks)                                                            |     3 |     1 | medium   |
| D17 | An intermediate span change overwrites the shared clock's saved position while it is still pending.         | packages/labkit/src/clock/useLabClocks.ts:41 (useLabClocks)                                                            |     3 |     3 | medium   |
| D18 | Changing the duration and an opening option together can move the clock to a different pass.                | packages/labkit/src/clock/useTrialClockSetup.ts:50 (reopen)                                                            |     4 |     2 | medium   |
| D19 | Reloading after a trial is re-enabled can restore the previous clock's position.                            | packages/labkit/src/clock/useTrialClockSetup.ts:183 (useTrialClockSetup)                                               |     4 |     1 | medium   |
| D20 | Disabling a trial clock leaves its old mix and history retained.                                            | packages/labkit/src/clock/useTrialClockSetup.ts:164 (useTrialClockSetup)                                               |     4 |     1 | medium   |
| D21 | Reopening a paused clock loses the transport's chosen speed and direction.                                  | packages/labkit/src/clock/useTrialClockSetup.ts:51 (reopen)                                                            |     5 |     1 | medium   |
| D22 | Setting an invalid speed poisons the shared transport hold.                                                 | packages/labkit/src/clock/useTransportControl.ts:39 (useTransportControl)                                              |     5 |     1 | low      |
