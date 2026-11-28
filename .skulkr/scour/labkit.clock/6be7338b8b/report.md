# labkit.clock: saturation

Repeated blind reviews of the area `labkit.clock` (15 files, 1020 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 15%, the next defect would cost over $1.96, or 40 occasions have run.
Stopped: ready to fix: 8.8 known defects per thousand lines, at least 5. The next defect should cost about $0.77. `skulkr scour report labkit.clock` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.18 |    $0.06 |     0.2 |
|   2 | claude |        1 |   0 |        3 |   2 |   1 |        4.0 |    1.0 |    25.0% | $0.90 |    $0.36 |     1.4 |
|   3 | claude |        2 |   2 |        5 |   4 |   1 |       10.3 |    5.3 |    53.3% | $0.97 |    $0.41 |     1.7 |
|   4 | claude |        3 |   3 |        8 |   7 |   1 |       26.4 |   18.4 |    71.0% | $0.75 |    $0.35 |     1.8 |
|   5 | claude |        3 |   1 |        9 |   6 |   3 |       13.8 |    4.8 |    40.0% | $0.69 |    $0.39 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        3 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        7 |       11.7 |    4.7 |    43.9% |       – |
| all sources    | Chao2     |         5 |        9 |       13.8 |    4.8 |    40.0% |       – |
| codex × claude | Chapman   |         – |        9 |       15.0 |    6.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                                                                                   | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Trial clock hooks call useSyncExternalStore without a server snapshot, so React server rendering throws even when the instrument has no clock         | packages/labkit/src/clock/useTrialClockSetup.ts:71 (useSeededClock)                                                                     |     1 |     1 |      0 | medium   |
| D2  | An infinite held time on a non-seekable looping clock makes runTo loop forever and block the thread                                                   | packages/labkit/src/clock/runTo.ts:14 (runTo)                                                                                           |     1 |     1 |      1 | high     |
| D3  | toggle uses the playing value captured when the control was made, so two toggles before a rerender repeat play or pause instead of undoing each other | packages/labkit/src/clock/transportControl.ts:86 (toggle)                                                                               |     1 |     1 |      0 | medium   |
| D4  | A HeldClock held at the time its clock opens never fires a frame, so useClockFrame inside it never runs                                               | packages/labkit/src/clock/HeldClock.tsx:24 (holdAt), :73 (HeldClock effect)                                                             |     3 |     0 |      2 | medium   |
| D5  | Play does nothing for an endless looping clock played backward to its start                                                                           | packages/labkit/src/clock/transportControl.ts:46 (playedOut), :78 (play)                                                                |     3 |     0 |      2 | medium   |
| D6  | A live trial clock ignores changes to seekable, step, speeds or start in its declaration, while HeldClock treats the same change as a new clock       | packages/labkit/src/clock/useTrialClockSetup.ts:33 (shape), :140 (declare layout effect)                                                |     4 |     0 |      1 | medium   |
| D7  | A held clock that is not seekable and has no step warns once per frame and once per re-render instead of once                                         | packages/labkit/src/clock/HeldClock.tsx:31 (holdAt)                                                                                     |     4 |     0 |      1 | low      |
| D8  | A held clock that is not seekable and opens past 0 stays at its opening time instead of moving to `at` for every earlier frame                        | packages/labkit/src/clock/runTo.ts:13 (runTo), packages/labkit/src/clock/HeldClock.tsx:30 (holdAt)                                      |     4 |     0 |      1 | low      |
| D9  | The transport shows the held speed instead of the rate a playing clock actually runs at                                                               | packages/labkit/src/clock/transportHold.ts:33 (clock.subscribe), packages/labkit/src/clock/TrialTransport.tsx:66 (rate={control.speed}) |     5 |     0 |      1 | low      |
