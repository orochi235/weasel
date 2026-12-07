# routing.interactions.dispatcher.gestures: saturation

Repeated blind reviews of the area `routing.interactions.dispatcher.gestures` (12 files, 1997 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report routing.interactions.dispatcher.gestures` rewrites this file from the ledger.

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
|   6 | codex  |        0 |   0 |       26 |  12 |   7 |       34.6 |    8.6 |    18.0% | $0.24 |    $0.06 |     0.4 |
|   7 | codex  |       14 |  10 |       36 |  20 |   8 |       57.4 |   21.4 |    26.0% | $0.68 |    $0.06 |     3.4 |
|   8 | codex  |       15 |   6 |       42 |  21 |  11 |       59.5 |   17.5 |    22.0% | $0.61 |    $0.07 |     2.9 |
|   9 | codex  |       10 |   2 |       44 |  21 |   9 |       65.8 |   21.8 |    20.4% | $0.68 |    $0.08 |     2.8 |
|  10 | codex  |       13 |   2 |       46 |  22 |   7 |       77.1 |   31.1 |    19.4% | $0.52 |    $0.09 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       24 |       52.8 |   28.8 |    21.3% |       – |
| all sources | Chao2     |        47 |       53 |       10.0 |   33.1 |    22.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                                                                | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A listener can remain subscribed after unsubscribing during deferred activation.                                                         | packages/routing/src/interactions/dispatcher/deferredStart.ts:20                                                     |     1 |     7 | medium   |
| D2  | A declined key binding can show a refusal even when another action passed its enabled gate                                               | packages/routing/src/interactions/dispatcher/dispatcher.ts:122 (route)                                               |     2 |     4 | medium   |
| D3  | Nested dispatch can give later candidates the inner event's view and platform                                                            | packages/routing/src/interactions/dispatcher/dispatcher.ts:98 (handleInput)                                          |     2 |     4 | medium   |
| D4  | A deferred drag never starts for supported synthetic input without client coordinates                                                    | packages/routing/src/interactions/dispatcher/deferredStart.ts:26 (onMove)                                            |     2 |     1 | low      |
| D5  | Wheel callbacks can run on handles already ended by another wheel callback                                                               | packages/routing/src/interactions/dispatcher/gestureRun.ts:168 (pumpGesture)                                         |     2 |     4 | medium   |
| D6  | Canceling all gestures during a hand-off can start another drag                                                                          | packages/routing/src/interactions/dispatcher/handOff.ts:21 (handOff)                                                 |     2 |     4 | medium   |
| D7  | Hand-off loses the keymap that supplied the winning drag binding                                                                         | packages/routing/src/interactions/dispatcher/handOff.ts:20 (handOff)                                                 |     2 |     4 | medium   |
| D8  | Predictions report immediate carry actions as eligible before the drop                                                                   | packages/routing/src/interactions/dispatcher/dispatcher.ts:170 (createDispatcher)                                    |     2 |     2 | medium   |
| D9  | An ongoing action bound to a click can remain in flight after the pointer releases                                                       | packages/routing/src/interactions/dispatcher/gestureRun.ts:274 (invokeAction)                                        |     2 |     5 | medium   |
| D10 | A wheel routed to a shared dispatcher can use another view's camera during a drag                                                        | packages/routing/src/interactions/dispatcher/dispatchCore.ts:224 (createDispatchCore)                                |     2 |     1 | low      |
| D11 | A release that first crosses an action's drag threshold does not start the action                                                        | packages/routing/src/interactions/dispatcher/deferredStart.ts:44 (onEnd)                                             |     2 |     2 | medium   |
| D12 | An older drag's passing move can cancel its replacement.                                                                                 | packages/routing/src/interactions/dispatcher/gestureRun.ts:161 (pumpGesture)                                         |     3 |     1 | low      |
| D13 | A reentrant start can overwrite another ongoing handle.                                                                                  | packages/routing/src/interactions/dispatcher/gestureRun.ts:317 (invokeAction)                                        |     3 |     2 | low      |
| D14 | An outer surface can consume a wheel event meant for a surface inside a shadow root.                                                     | packages/routing/src/interactions/dispatcher/dispatchCore.ts:152 (landedNestedIn)                                    |     3 |     3 | medium   |
| D15 | Replacing the view resolver abandons existing pointer pins.                                                                              | packages/routing/src/interactions/dispatcher/dispatchCore.ts:218 (createDispatchCore)                                |     3 |     5 | medium   |
| D16 | Prediction reports an ordinary wheel binding for a wheel event claimed by a running drag.                                                | packages/routing/src/interactions/dispatcher/dispatcherApi.ts:200 (Dispatcher.resolveOnly)                           |     3 |     1 | low      |
| D17 | A wheel event consumed by a gesture produces no dispatch trace.                                                                          | packages/routing/src/interactions/dispatcher/dispatcher.ts:103 (handleInput)                                         |     3 |     1 | low      |
| D18 | Input-only cancellation can cancel a UI action as it starts.                                                                             | packages/routing/src/interactions/dispatcher/gestureRun.ts:126 (endAllGestures)                                      |     3 |     1 | low      |
| D19 | A non-finite trace limit can make recording unbounded.                                                                                   | packages/routing/src/interactions/dispatcher/dispatchTrace.ts:52 (createTraceRing)                                   |     3 |     2 | low      |
| D20 | A canceled deferred start that throws can remove its replacement drag from flight.                                                       | packages/routing/src/interactions/dispatcher/gestureRun.ts:292 (invokeAction)                                        |     4 |     5 | medium   |
| D21 | Prediction reports an action for a misbound hover even though the action cannot run.                                                     | packages/routing/src/interactions/dispatcher/dispatcher.ts:169 (createDispatcher)                                    |     4 |     1 | low      |
| D22 | A keymap cascade records a dispatch failure before a later keymap handles the same input successfully.                                   | packages/routing/src/interactions/dispatcher/dispatcher.ts:120 (route)                                               |     4 |     2 | low      |
| D23 | Misbinding warning keys remain stored after their actions are removed and accumulate over time.                                          | packages/routing/src/interactions/dispatcher/gestureRun.ts:226 (reportMisbound)                                      |     4 |     2 | low      |
| D24 | Deferred drag thresholds are measured in scaled surface units, so surface scaling changes how far the pointer must move to start a drag. | packages/routing/src/interactions/dispatcher/deferredStart.ts:27 (deferredStart)                                     |     5 |     1 | medium   |
| D25 | Directly dispatched keys with unspecified physical codes can collide on the same held-gesture ID.                                        | packages/routing/src/interactions/dispatcher/gestureIds.ts:60 (keyHeldGestureId)                                     |     5 |     1 | low      |
| D26 | Press-time prediction reports ongoing bindings as winners even though dispatch rejects them.                                             | packages/routing/src/interactions/dispatcher/gestureRun.ts:268 (invokeAction)                                        |     5 |     1 | low      |
| D27 | A keyboard-off dispatcher that activates first on a shared surface keeps a keyboard-on one from ever taking the keys                     | packages/routing/src/interactions/dispatcher/dispatchCore.ts:236 (createDispatchCore → activate)                     |     – |     0 | medium   |
| D28 | A press in a nested surface without the pointer channel is run by the outer dispatcher, but the outer never activates for it             | packages/routing/src/interactions/dispatcher/dispatchCore.ts:236 (activate) vs dispatchCore.ts:181 (pressedNestedIn) |     – |     0 | low      |
| D29 | A multitouch gesture whose opening event lacks an angle never accumulates rotation                                                       | packages/routing/src/interactions/dispatcher/gestureFacts.ts:72 (begin) / :85 (turn)                                 |     – |     0 | low      |
| D30 | A drag deferred by its threshold shows its `activeCursor` before the pointer has crossed the threshold                                   | packages/routing/src/interactions/dispatcher/gestureRun.ts:283 (invokeAction) with deferredStart.ts:58               |     – |     0 | low      |
| D31 | An exception thrown by an ongoing handle's onMove or onWheel escapes dispatch, while throws from start, run and onEnd are caught         | packages/routing/src/interactions/dispatcher/gestureRun.ts:164 (pumpGesture)                                         |     – |     0 | low      |
| D32 | A wheel over a nested surface whose wheel channel is off is handled by the outer surface, which never activates for it                   | packages/routing/src/interactions/dispatcher/dispatchCore.ts:206 (activate); channels/wheel.ts:24 (onWheel)          |     – |     0 | low      |
| D33 | A drag that is handed off is re-ranked without keymap routing                                                                            | packages/routing/src/interactions/dispatcher/handOff.ts:19 (handOff)                                                 |     – |     0 | low      |
| D34 | A deferred drag can start twice when its start callback dispatches a move                                                                | packages/routing/src/interactions/dispatcher/deferredStart.ts:38 (begin)                                             |     7 |     3 | medium   |
| D35 | A deferred drag skips its end when the release crosses the threshold and the move callback throws                                        | packages/routing/src/interactions/dispatcher/deferredStart.ts:66 (onEnd)                                             |     7 |     4 | medium   |
| D36 | A subscription that cancels its own gesture and then throws ends the handle twice                                                        | packages/routing/src/interactions/dispatcher/gestureRun.ts:329 (invokeAction)                                        |     7 |     3 | medium   |
| D37 | A drag hand-off can replace a new drag that the old handle's end callback opened                                                         | packages/routing/src/interactions/dispatcher/handOff.ts:20 (handOff)                                                 |     7 |     4 | medium   |
| D38 | Actual traces omit keymap-only decisions that prediction can explain                                                                     | packages/routing/src/interactions/dispatcher/dispatcher.ts:159 (route)                                               |     7 |     1 | low      |
| D39 | A cascading keymap trace drops the first pass that declined the input                                                                    | packages/routing/src/interactions/dispatcher/dispatcher.ts:159 (route)                                               |     7 |     4 | medium   |
| D40 | A nested reroute can give a fallback action another view's deps and rules                                                                | packages/routing/src/interactions/dispatcher/dispatchCore.ts:207 (createDispatchCore)                                |     7 |     4 | medium   |
| D41 | Unsubscribing an ending handle can erase a replacement drag's facts                                                                      | packages/routing/src/interactions/dispatcher/gestureRun.ts:81 (endGesture)                                           |     7 |     1 | medium   |
| D42 | A drag hand-off resolves a new action without recording the decision in the trace                                                        | packages/routing/src/interactions/dispatcher/dispatcher.ts:134 (handleRouted)                                        |     7 |     1 | low      |
| D43 | resolveAll promises claim-barred matches that it omits                                                                                   | packages/routing/src/interactions/dispatcher/dispatcherApi.ts:217 (Dispatcher.resolveAll)                            |     7 |     1 | low      |
| D44 | A cascading keymap can invoke the same action twice on one input                                                                         | packages/routing/src/interactions/dispatcher/dispatcher.ts:149 (route)                                               |     8 |     1 | medium   |
| D45 | Prediction reports a binding as the winner of a key that is already held                                                                 | packages/routing/src/interactions/dispatcher/dispatcher.ts:205 (resolveOnly)                                         |     8 |     1 | low      |
| D46 | Stopping one dispatcher watch silences another watch that uses the same callback                                                         | packages/routing/src/interactions/dispatcher/dispatcherWatch.ts:17 (sync)                                            |     8 |     1 | low      |
| D47 | A zero-capacity trace ring notifies listeners for entries it discarded                                                                   | packages/routing/src/interactions/dispatcher/dispatchTrace.ts:58 (createTraceRing)                                   |     8 |     1 | low      |
| D48 | Removing a pinned view can send its pointer release to an unrelated view                                                                 | packages/routing/src/interactions/dispatcher/dispatchCore.ts:227 (routeAt)                                           |     8 |     1 | medium   |
| D49 | A deferred drag stays alive after its handle subscription fails                                                                          | packages/routing/src/interactions/dispatcher/deferredStart.ts:55 (onMove)                                            |     8 |     3 | medium   |
| D50 | A gesture canceled synchronously during its deferred subscription still receives a move after its end                                    | packages/routing/src/interactions/dispatcher/deferredStart.ts:55 (onMove)                                            |     9 |     2 | medium   |
| D51 | Canceling all gestures inside a start that returns an empty handle still passes the input on and starts the next candidate action        | packages/routing/src/interactions/dispatcher/gestureRun.ts:305 (invokeAction)                                        |     9 |     1 | medium   |
| D52 | A pointer release leaves a drag in flight when the coordinate mapper throws during endGesture                                            | packages/routing/src/interactions/dispatcher/gestureRun.ts:80 (endGesture)                                           |    10 |     1 | medium   |
| D53 | The synthetic move sent on a threshold-crossing release leaves the release point out of the drag trail                                   | packages/routing/src/interactions/dispatcher/deferredStart.ts:66 (onEnd)                                             |    10 |     1 | medium   |
