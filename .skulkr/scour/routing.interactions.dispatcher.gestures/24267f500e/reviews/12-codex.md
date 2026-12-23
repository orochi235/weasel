## Canceling from an action's start leaves the pending gesture's facts behind
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:332 (invokeAction)
- scenario: An ongoing pointer action calls cancelAll synchronously from start, as supported by this function. Its press trail and origin have already been stored, but endAllGestures drops facts only for handles already in flight. Both the empty and nonempty return paths abandon the start without deleting those facts. Repeating with fresh touch pointer IDs retains each press after teardown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending gesture facts are outside teardown ownership
- confidence: sure

## A failing outer start erases a replacement drag's facts
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:320 (invokeAction)
- scenario: A custom start synchronously dispatches a replacement drag for the same pointer, then throws. The replacement is already in flight when the outer catch drops its origin, trail and modifier roles. The next move reaches the replacement with its drag facts missing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: failure cleanup identifies the slot without checking its owner
- confidence: sure

## A release that first crosses a drag threshold ignores the action's hand-off
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:90 (onEnd)
- scenario: Give the diagram reorder drag binding a drag threshold and configure its reorder bounds. Release outside those bounds with no preceding move beyond the threshold. The dispatcher starts reorder and feeds it the release as a move. Reorder returns pass, but the wrapper ignores that result and commits reorder instead of canceling it and offering the drag to the next candidate. A move at the same point before release would hand off.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/handOff.ts
- size: design
- cause: release-as-move bypasses normal move result handling
- confidence: sure

## A duplicate press overwrites the facts of a drag opened by the old handle's cleanup
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:291 (invokeAction)
- scenario: Use the replacement pattern exercised in dispatcher.reentrant.test.ts, where an old handle's unsubscribe synchronously dispatches a new drag in its own slot at x=50. Replace the old handle by dispatching another down at x=10 while it is in flight. The outer invocation ends the old handle, which opens the x=50 drag, then overwrites the replacement's facts with x=10 before it detects the slot is occupied. The surviving drag's next move reports a start at x=10.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ownership checked after gesture facts are overwritten
- confidence: sure

## Hand-off can feed its move and trail to a replacement opened by a trace subscriber
- where: packages/routing/src/interactions/dispatcher/handOff.ts:33 (handOff)
- scenario: Subscribe to a recording DispatchTrace and, on a hand-off record, cancel the dispatcher and synchronously dispatch a new drag under the same pointer ID. The trace push calls the subscriber before handOff restores the old trail and pumps the triggering move. The replacement receives the old drag's samples, move and passed-action exclusions even though it opened independently. Turning tracing off avoids the behavior.
- evidence: read
- severity: low
- fix:
- size: function
- cause: trace callback can replace the slot before continuation
- confidence: sure

## A move delivered during initial subscription cannot hand off the drag
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:360 (invokeAction)
- scenario: An ongoing drag handle's subscribe immediately calls changed, and a dispatcher subscriber uses that notification to synchronously send the held pointer's next move. If the drag returns pass for that move, pumpGesture sees the registered handle but finds no opened press record, since invokeAction only installs it after subscribe returns. The original action remains in flight and can commit on release despite having passed.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/inFlightGestures.ts
- size: function
- cause: subscription runs before drag hand-off metadata is published
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/deferredStart.ts
packages/routing/src/interactions/dispatcher/dispatchCore.ts
packages/routing/src/interactions/dispatcher/dispatchRecord.ts
packages/routing/src/interactions/dispatcher/dispatchTrace.ts
packages/routing/src/interactions/dispatcher/dispatcher.ts
packages/routing/src/interactions/dispatcher/dispatcherApi.ts
packages/routing/src/interactions/dispatcher/dispatcherWatch.ts
packages/routing/src/interactions/dispatcher/firstSeen.ts
packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts
packages/routing/src/interactions/dispatcher/gestureFacts.ts
packages/routing/src/interactions/dispatcher/gestureIds.ts
packages/routing/src/interactions/dispatcher/gestureRun.ts
packages/routing/src/interactions/dispatcher/handOff.ts

<!-- done: 6 findings, files read: 13 -->
