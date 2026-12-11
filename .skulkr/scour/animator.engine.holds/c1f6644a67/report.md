# animator.engine.holds: saturation

Repeated blind reviews of the area `animator.engine.holds` (7 files, 1000 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $2.04. `skulkr scour report animator.engine.holds` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.16 |    $0.58 |     3.6 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.94 |    $0.77 |     6.1 |
|   3 | claude |        3 |   3 |        7 |   7 |   0 |       21.0 |   14.0 |    85.7% | $1.88 |    $0.71 |     7.2 |
|   4 | claude |        3 |   3 |       10 |  10 |   0 |       43.8 |   33.8 |    93.1% | $0.93 |    $0.59 |     3.3 |
|   5 | claude |        2 |   1 |       11 |  10 |   1 |       29.0 |   18.0 |    79.4% | $1.39 |    $0.66 |     4.9 |
|   6 | claude |        1 |   0 |       11 |  10 |   0 |       48.5 |   37.5 |    73.6% | $1.94 |    $0.84 |     6.5 |
|   7 | claude |        1 |   0 |       11 |   9 |   1 |       26.4 |   15.4 |    62.0% | $1.03 |    $0.93 |     3.3 |
|   8 | claude |        2 |   1 |       12 |  10 |   0 |       51.4 |   39.4 |    60.6% | $1.97 |    $1.02 |     6.7 |
|   9 | claude |        3 |   1 |       13 |  10 |   1 |       33.0 |   20.0 |    51.3% | $1.32 |    $1.04 |     4.4 |
|  10 | claude |        1 |   0 |       13 |   9 |   2 |       31.2 |   18.2 |    42.9% | $1.23 |    $1.14 |     3.8 |
|  11 | claude |        1 |   0 |       13 |   9 |   2 |       31.4 |   18.4 |    41.0% | $1.20 |    $1.23 |     4.2 |
|  12 | claude |        2 |   0 |       13 |   8 |   3 |       22.8 |    9.8 |    32.6% | $1.75 |    $1.36 |     5.7 |
|  13 | claude |        1 |   0 |       13 |   8 |   2 |       27.8 |   14.8 |    32.0% | $1.74 |    $1.50 |     4.7 |
|  14 | claude |        3 |   1 |       14 |   9 |   1 |       30.7 |   16.7 |    32.8% | $1.95 |    $1.53 |     5.4 |
|  15 | codex  |        0 |   0 |       14 |   9 |   1 |       30.8 |   16.8 |    32.8% | $0.22 |    $1.55 |     0.1 |
|  16 | codex  |        1 |   1 |       15 |  10 |   1 |       36.1 |   21.1 |    35.2% | $0.24 |    $1.46 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         2 |        3 |        3.3 |    0.3 |    25.0% |       – |
| codex          | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |        26 |       17 |       16.0 |   16.0 |    30.5% |       – |
| claude × codex | Chapman   |         – |       15 |       29.0 |   14.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                                                                   | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | leaveHold skips taking up `beside` when the committing setter throws, leaving it set on a target no hold covers                                       | packages/animator/src/engine/holds.ts:134 (leaveHold)                                                                   |     1 |      3 |     0 | low      |
| D2  | openHold's leave skips the re-show when leaveHold throws, unlike holdRows' leave, which re-shows in a finally                                         | packages/animator/src/engine/holds.ts:189 (openHold, leave)                                                             |     1 |      6 |     0 | medium   |
| D3  | A function weight that throws as animator.hold starts is deferred to the next frame, while a throwing value throws to the caller                      | packages/animator/src/engine/holdAnimation.ts:23 (startHold)                                                            |     2 |      1 |     0 | low      |
| D4  | A table's pooled hold layers are never dropped, so peak per-row hold overlap is paid on every later fold and kept in memory                           | packages/animator/src/engine/holdStore.ts:216 (createHoldStore free)                                                    |     2 |      1 |     0 | low      |
| D5  | A handed-off spring's setTarget called from its own onDone commits the new target with no motion, where the main-thread spring ignores it             | packages/animator/src/engine/handoff/start.ts:164 (handOffPhysics, setTarget)                                           |     3 |      2 |     0 | medium   |
| D6  | A taken-back run whose continuation throws as it starts stays on the table headless, then finishes at its old end time                                | packages/animator/src/engine/handoff/takeBack.ts:43 (continueOnMainThread), via run.ts:133-138 (release)                |     3 |      1 |     0 | low      |
| D7  | setTarget/setVelocity on a handed-off spring taken back while playing backward are silently dropped                                                   | packages/animator/src/engine/handoff/start.ts:165 (handOffPhysics, setTarget), :186 (setVelocity)                       |     3 |      3 |     0 | low      |
| D8  | A rows hold released without commit leaves its share in the row's folded delta while another hold stays on the row                                    | packages/animator/src/engine/holdRows.ts:38 (startHoldRows, letGo)                                                      |     4 |      4 |     0 | medium   |
| D9  | openHold leaves the hold registered on its target when its first fold throws                                                                          | packages/animator/src/engine/holds.ts:182 (openHold)                                                                    |     4 |      1 |     0 | low      |
| D10 | startHoldRows leaks the hold when construction fails after the rows were entered                                                                      | packages/animator/src/engine/holdRows.ts:75 (startHoldRows)                                                             |     4 |      1 |     0 | low      |
| D11 | A hold whose value function throws keeps the weight it just read and shows a stale value until it is next asked                                       | packages/animator/src/engine/holds.ts:172 (openHold, value source); packages/animator/src/engine/holdStore.ts:107 (ask) |     5 |      1 |     0 | low      |
| D12 | A forward take-back started inside a loop run backward seeds its tween continuation at its end, so the run snaps to its destination                   | packages/animator/src/engine/handoff/takeBack.ts:51 (continueOnMainThread)                                              |     8 |      1 |     0 | low      |
| D13 | A rows hold stays registered after every one of its rows has been let go, and its layer stays in the store                                            | packages/animator/src/engine/holdRows.ts:35 (startHoldRows → letGo)                                                     |     9 |      1 |     0 | low      |
| D14 | Releasing a hold under others whose weights sum to just under 1 scales the committed shift by 1 / (1 - rest), which jumps abruptly at the 1e-9 cutoff | packages/animator/src/engine/holds.ts:63 (settle)                                                                       |    14 |      1 |     0 | low      |
| D15 | A reverse take-back less than 1 ms from the run's start samples at the 1 ms duration floor, so the animation jumps forward briefly before it reverses | packages/animator/src/engine/handoff/takeBack.ts:62 (continueOnMainThread)                                              |    16 |      0 |     1 | low      |
| D16 | A setter that throws in holdRows' leave stops the loop early, so the rows after it stay held forever                                                  | packages/animator/src/engine/holdRows.ts:51 (startHoldRows → leave)                                                     |     – |      0 |     0 | medium   |
| D17 | A release that throws leaves the hold registered on the animator's table                                                                              | packages/animator/src/engine/holdAnimation.ts:45, packages/animator/src/engine/holdRows.ts:86 (release)                 |     – |      0 |     0 | low      |
