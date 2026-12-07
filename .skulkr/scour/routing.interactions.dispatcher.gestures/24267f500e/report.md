# routing.interactions.dispatcher.gestures: saturation

Repeated blind reviews of the area `routing.interactions.dispatcher.gestures` (12 files, 1997 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.08. `skulkr scour report routing.interactions.dispatcher.gestures` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       11 |  10 |       11 |  10 |   1 |       22.3 |   11.3 |    69.4% | $0.31 |    $0.03 |     2.0 |
|   3 | codex  |       15 |   8 |       19 |  12 |   6 |       27.0 |    8.0 |    29.6% | $0.39 |    $0.04 |     2.5 |
|   4 | codex  |       13 |   4 |       23 |  13 |   4 |       38.8 |   15.8 |    27.0% | $0.30 |    $0.04 |     2.0 |
|   5 | codex  |       14 |   3 |       26 |  12 |   7 |       34.2 |    8.2 |    17.2% | $0.30 |    $0.05 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        36 |        0 |        0.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |         6 |       26 |       34.6 |    8.6 |    18.0% |       – |
| all sources | Chao2     |        42 |       26 |        5.0 |   10.0 |    21.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                                      | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A listener can remain subscribed after unsubscribing during deferred activation.                                                         | packages/routing/src/interactions/dispatcher/deferredStart.ts:20                           |     1 |     5 | medium   |
| D2  | A declined key binding can show a refusal even when another action passed its enabled gate                                               | packages/routing/src/interactions/dispatcher/dispatcher.ts:122 (route)                     |     2 |     4 | medium   |
| D3  | Nested dispatch can give later candidates the inner event's view and platform                                                            | packages/routing/src/interactions/dispatcher/dispatcher.ts:98 (handleInput)                |     2 |     4 | medium   |
| D4  | A deferred drag never starts for supported synthetic input without client coordinates                                                    | packages/routing/src/interactions/dispatcher/deferredStart.ts:26 (onMove)                  |     2 |     1 | low      |
| D5  | Wheel callbacks can run on handles already ended by another wheel callback                                                               | packages/routing/src/interactions/dispatcher/gestureRun.ts:168 (pumpGesture)               |     2 |     4 | medium   |
| D6  | Canceling all gestures during a hand-off can start another drag                                                                          | packages/routing/src/interactions/dispatcher/handOff.ts:21 (handOff)                       |     2 |     4 | medium   |
| D7  | Hand-off loses the keymap that supplied the winning drag binding                                                                         | packages/routing/src/interactions/dispatcher/handOff.ts:20 (handOff)                       |     2 |     4 | medium   |
| D8  | Predictions report immediate carry actions as eligible before the drop                                                                   | packages/routing/src/interactions/dispatcher/dispatcher.ts:170 (createDispatcher)          |     2 |     2 | medium   |
| D9  | An ongoing action bound to a click can remain in flight after the pointer releases                                                       | packages/routing/src/interactions/dispatcher/gestureRun.ts:274 (invokeAction)              |     2 |     2 | medium   |
| D10 | A wheel routed to a shared dispatcher can use another view's camera during a drag                                                        | packages/routing/src/interactions/dispatcher/dispatchCore.ts:224 (createDispatchCore)      |     2 |     1 | low      |
| D11 | A release that first crosses an action's drag threshold does not start the action                                                        | packages/routing/src/interactions/dispatcher/deferredStart.ts:44 (onEnd)                   |     2 |     2 | medium   |
| D12 | An older drag's passing move can cancel its replacement.                                                                                 | packages/routing/src/interactions/dispatcher/gestureRun.ts:161 (pumpGesture)               |     3 |     1 | low      |
| D13 | A reentrant start can overwrite another ongoing handle.                                                                                  | packages/routing/src/interactions/dispatcher/gestureRun.ts:317 (invokeAction)              |     3 |     2 | low      |
| D14 | An outer surface can consume a wheel event meant for a surface inside a shadow root.                                                     | packages/routing/src/interactions/dispatcher/dispatchCore.ts:152 (landedNestedIn)          |     3 |     3 | medium   |
| D15 | Replacing the view resolver abandons existing pointer pins.                                                                              | packages/routing/src/interactions/dispatcher/dispatchCore.ts:218 (createDispatchCore)      |     3 |     1 | medium   |
| D16 | Prediction reports an ordinary wheel binding for a wheel event claimed by a running drag.                                                | packages/routing/src/interactions/dispatcher/dispatcherApi.ts:200 (Dispatcher.resolveOnly) |     3 |     1 | low      |
| D17 | A wheel event consumed by a gesture produces no dispatch trace.                                                                          | packages/routing/src/interactions/dispatcher/dispatcher.ts:103 (handleInput)               |     3 |     1 | low      |
| D18 | Input-only cancellation can cancel a UI action as it starts.                                                                             | packages/routing/src/interactions/dispatcher/gestureRun.ts:126 (endAllGestures)            |     3 |     1 | low      |
| D19 | A non-finite trace limit can make recording unbounded.                                                                                   | packages/routing/src/interactions/dispatcher/dispatchTrace.ts:52 (createTraceRing)         |     3 |     2 | low      |
| D20 | A canceled deferred start that throws can remove its replacement drag from flight.                                                       | packages/routing/src/interactions/dispatcher/gestureRun.ts:292 (invokeAction)              |     4 |     1 | low      |
| D21 | Prediction reports an action for a misbound hover even though the action cannot run.                                                     | packages/routing/src/interactions/dispatcher/dispatcher.ts:169 (createDispatcher)          |     4 |     1 | low      |
| D22 | A keymap cascade records a dispatch failure before a later keymap handles the same input successfully.                                   | packages/routing/src/interactions/dispatcher/dispatcher.ts:120 (route)                     |     4 |     2 | low      |
| D23 | Misbinding warning keys remain stored after their actions are removed and accumulate over time.                                          | packages/routing/src/interactions/dispatcher/gestureRun.ts:226 (reportMisbound)            |     4 |     2 | low      |
| D24 | Deferred drag thresholds are measured in scaled surface units, so surface scaling changes how far the pointer must move to start a drag. | packages/routing/src/interactions/dispatcher/deferredStart.ts:27 (deferredStart)           |     5 |     1 | medium   |
| D25 | Directly dispatched keys with unspecified physical codes can collide on the same held-gesture ID.                                        | packages/routing/src/interactions/dispatcher/gestureIds.ts:60 (keyHeldGestureId)           |     5 |     1 | low      |
| D26 | Press-time prediction reports ongoing bindings as winners even though dispatch rejects them.                                             | packages/routing/src/interactions/dispatcher/gestureRun.ts:268 (invokeAction)              |     5 |     1 | low      |
