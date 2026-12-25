# clock: saturation

Repeated blind reviews of the area `clock` (14 files, 1078 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report clock` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.1 |
|   2 | claude |        4 |   4 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $1.11 |    $0.18 |     2.6 |
|   3 | claude |        3 |   2 |        9 |   8 |   1 |       18.3 |    9.3 |    71.1% | $0.71 |    $0.22 |     2.6 |
|   4 | claude |        4 |   2 |       11 |   9 |   1 |       24.5 |   13.5 |    59.9% | $0.76 |    $0.25 |     2.6 |
|   5 | claude |        3 |   1 |       12 |   8 |   3 |       20.5 |    8.5 |    39.6% | $0.87 |    $0.30 |     3.1 |
|   6 | claude |        5 |   2 |       14 |   9 |   3 |       25.3 |   11.3 |    36.1% | $1.02 |    $0.33 |     4.4 |
|   7 | claude |        5 |   1 |       15 |   9 |   2 |       32.4 |   17.4 |    31.0% | $1.04 |    $0.38 |     3.6 |
|   8 | claude |        2 |   0 |       15 |   9 |   2 |       32.7 |   17.7 |    29.2% | $0.76 |    $0.43 |     2.3 |
|   9 | claude |        4 |   0 |       15 |   7 |   4 |       20.4 |    5.4 |    18.6% | $0.79 |    $0.48 |     2.8 |
|  10 | claude |        3 |   1 |       16 |   8 |   4 |       23.2 |    7.2 |    20.0% | $1.28 |    $0.53 |     3.3 |
|  11 | claude |        5 |   1 |       17 |   8 |   3 |       26.7 |    9.7 |    18.2% | $0.94 |    $0.55 |     3.5 |
|  12 | claude |        3 |   0 |       17 |   7 |   3 |       24.5 |    7.5 |    14.8% | $1.05 |    $0.62 |     3.7 |
|  13 | codex  |        1 |   1 |       18 |   8 |   3 |       27.8 |    9.8 |    16.7% | $0.23 |    $0.60 |     0.2 |
|  14 | codex  |        1 |   0 |       18 |   7 |   4 |       23.7 |    5.7 |    14.0% | $0.14 |    $0.60 |     0.2 |
|  15 | codex  |       10 |  10 |       28 |  17 |   4 |       61.7 |   33.7 |    29.4% | $0.30 |    $0.40 |     1.3 |
|  16 | codex  |        7 |   1 |       29 |  12 |  10 |       35.8 |    6.8 |    17.1% | $0.32 |    $0.40 |     1.2 |
|  17 | codex  |        9 |   3 |       32 |  12 |  10 |       38.8 |    6.8 |    15.1% | $0.33 |    $0.37 |     1.6 |
|  18 | codex  |        6 |   2 |       34 |  14 |   9 |       44.3 |   10.3 |    16.7% | $0.28 |    $0.36 |     1.0 |
|  19 | codex  |       11 |   2 |       36 |  13 |  10 |       44.0 |    8.0 |    13.5% | $0.38 |    $0.35 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       18 |       20.4 |    2.4 |     9.3% |       – |
| all sources    | Chao2     |        19 |       36 |       19.0 |  308.0 |    89.5% |       – |
| codex × claude | Chapman   |         – |       36 |      344.0 |  308.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                          | where                                                                                                                                      | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A rate reversal inside one frame integrates to zero displacement and misses the end of the run instead of stopping at the first endpoint reached                | packages/clock/src/clock.ts:176                                                                                                            |     1 |     1 |      0 | medium   |
| D2  | An external seek across a pass boundary leaves a hold active because the hold compares only elapsed, so a later span change snaps back to the old hold target   | packages/clock/src/hold.ts:139                                                                                                             |     1 |     1 |      0 | low      |
| D3  | A tiny accepted duration (Number.MIN_VALUE) makes elapsed/duration overflow to an infinite pass and a NaN phase                                                 | packages/clock/src/place.ts:16                                                                                                             |     1 |     1 |      0 | low      |
| D4  | clockPosition drops a loop set after the declaration, so a run reopened in a later pass opens already ended                                                     | packages/clock/src/clock.ts:10 (clockPosition)                                                                                             |     2 |     0 |      4 | medium   |
| D5  | A change a subscriber makes during a sync is partly undone when the sync finishes                                                                               | packages/clock/src/clock.ts:181 (syncTo)                                                                                                   |     2 |     0 |      3 | low      |
| D6  | createClock with a reopened position accepts a start: 'end' spec whose run never ends, and reset() then throws                                                  | packages/clock/src/clock.ts:313 (createClock)                                                                                              |     2 |     0 |      6 | low      |
| D7  | clockPosition records the rate partway through a ramp and drops the ramp                                                                                        | packages/clock/src/clock.ts:17 (clockPosition)                                                                                             |     2 |     0 |      2 | low      |
| D8  | Making an endless run finite places the playhead two different ways: a duration write keeps elapsed, while declare/override move it to the end of pass 0        | packages/clock/src/clock.ts:144 (applyRun) vs packages/clock/src/clock.ts:103 (setDuration)                                                |     3 |     0 |      9 | medium   |
| D9  | holdPosition puts a time near a pass's end onto the next pass's start when the sum rounds onto the boundary, which placeIn guards against                       | packages/clock/src/hold.ts:89 (elapsedOn)                                                                                                  |     3 |     0 |      3 | low      |
| D10 | A clock out of sight stays stalled when its target element is replaced while the loop sleeps                                                                    | packages/clock/src/useClockLoop.ts:83 (useClockLoop frame callback), packages/clock/src/useClockLoop.ts:98 (IntersectionObserver callback) |     4 |     0 |      3 | medium   |
| D11 | Clock.phase is documented as 1 once the run is over, but a fractional loop ends with phase below 1                                                              | packages/clock/src/types.ts:55 (Clock.phase doc), packages/clock/src/place.ts:10 (placeOf)                                                 |     4 |     0 |      3 | low      |
| D12 | shownInPass adds origin to elapsed before subtracting the pass start, so a fractional origin is lost to rounding at large elapsed values                        | packages/clock/src/hold.ts:9 (shownInPass)                                                                                                 |     5 |     0 |      1 | low      |
| D13 | A seek a subscriber makes when a ramp settles mid-advance is then shifted by that frame's displacement                                                          | packages/clock/src/clock.ts:166 (advance), packages/clock/src/clock.ts:176 (syncTo)                                                        |     6 |     0 |      2 | medium   |
| D14 | A sync that throws on one clock stops the shared frame loop for every clock in the registry                                                                     | packages/clock/src/useClockLoop.ts:89 (useClockLoop frame callback)                                                                        |     6 |     0 |      1 | low      |
| D15 | reset opens a numeric start that lies past the declared run's end at that time once the run has been made endless                                               | packages/clock/src/clock.ts:330 (createClock's opening)                                                                                    |     7 |     0 |      1 | low      |
| D16 | A clock that is not seekable still moves its playhead backward or forward when it is declared or overridden, or when its duration or loop is written            | packages/clock/src/clock.ts:142 (applyRun), packages/clock/src/clock.ts:92 (setDuration)                                                   |    10 |     0 |      2 | medium   |
| D17 | holdPosition treats a record with no duration as if it were recorded under the clock's current duration, so it misplaces the time once the duration has changed | packages/clock/src/hold.ts:74 (elapsedOn)                                                                                                  |    11 |     0 |      1 | low      |
| D18 | A sleeping clock loop never wakes when its offscreen target is cleared to null, so the playing clock stays frozen                                               | packages/clock/src/useClockLoop.ts:123 (sleeping loop's target check)                                                                      |    13 |     2 |      0 | medium   |
| D19 | A mix on a different transport passes the ownership check                                                                                                       | packages/clock/src/clock.ts:178 (openTransport)                                                                                            |    15 |     5 |      0 | medium   |
| D20 | Reset called from a declaration subscriber uses the preceding opening rate                                                                                      | packages/clock/src/clock.ts:304 (declare)                                                                                                  |    15 |     5 |      0 | medium   |
| D21 | Assigning the handle's frame step has no effect on runTo                                                                                                        | packages/clock/src/clock.ts:290 (createClock)                                                                                              |    15 |     2 |      0 | medium   |
| D22 | Holding a recorded pass start can restore it into the previous pass                                                                                             | packages/clock/src/hold.ts:96 (elapsedOn)                                                                                                  |    15 |     4 |      0 | medium   |
| D23 | A recorded default origin inherits the destination clock's new origin                                                                                           | packages/clock/src/hold.ts:87 (elapsedOn)                                                                                                  |    15 |     2 |      0 | medium   |
| D24 | A span shrink can leave a mixed clock beyond its new end                                                                                                        | packages/clock/src/run.ts:130 (applyRun)                                                                                                   |    15 |     3 |      0 | medium   |
| D25 | The property-test tolerance accepts any finite position on an endless run                                                                                       | packages/clock/src/pbt.fixture.ts:32 (near)                                                                                                |    15 |     5 |      0 | medium   |
| D26 | Removing a clock during another clock's frame still lets the removed clock advance once                                                                         | packages/clock/src/useClockLoop.ts:98 (useClockLoop)                                                                                       |    15 |     2 |      0 | medium   |
| D27 | Visibility targets in popout windows bypass clock gating                                                                                                        | packages/clock/src/useClockLoop.ts:28 (outOfSight)                                                                                         |    15 |     3 |      0 | low      |
| D28 | A failed sync can strand the only playing clock                                                                                                                 | packages/clock/src/useClockLoop.ts:108 (useClockLoop)                                                                                      |    15 |     2 |      0 | medium   |
| D29 | Seeking to the end of a pass with a fractional duration can land in the next pass                                                                               | packages/clock/src/hold.ts:23 (seekInPass)                                                                                                 |    16 |     1 |      0 | low      |
| D30 | A recorded pass end can reopen in the following pass after the loop count changes                                                                               | packages/clock/src/hold.ts:96 (elapsedOn)                                                                                                  |    17 |     1 |      0 | medium   |
| D31 | A held position with a legacy record that has no duration changes its source duration as the clock resizes                                                      | packages/clock/src/hold.ts:86 (elapsedOn)                                                                                                  |    17 |     1 |      0 | medium   |
| D32 | runTo rejects a negative target that seek clamps to zero                                                                                                        | packages/clock/src/sync.ts:92 (runForward)                                                                                                 |    17 |     1 |      0 | low      |
| D33 | A nested override can leave a different override stored from the one applied                                                                                    | packages/clock/src/clock.ts:311 (override)                                                                                                 |    18 |     2 |      0 | medium   |
| D34 | A ramp that touches the end and reverses stops the run only if a frame lands on the turn                                                                        | packages/clock/src/sync.ts:18 (endPassed)                                                                                                  |    18 |     2 |      0 | medium   |
| D35 | Property-test comparisons accept a finite and an infinite reading as equal                                                                                      | packages/clock/src/pbt.fixture.ts:32 (near)                                                                                                |    19 |     1 |      0 | low      |
| D36 | Running to a position already reached leaves the host timestamp anchored                                                                                        | packages/clock/src/sync.ts:116 (runForward)                                                                                                |    19 |     1 |      0 | low      |
