## A deferred drag loses the release commit when its synthetic move passes
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:92 (onEnd)
- scenario: A thresholded drag first crosses its threshold at pointerup, and its newly started handle returns 'pass' from the synthetic onMove. The wrapper ignores that result and commits that handle, even though the same sample arriving as a pointermove would cancel it and offer the drag to the next binding.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/handOff.ts
- size: design
- cause: release sampling bypasses the hand-off path
- confidence: sure

## A pencil stroke drops the lift point once its drag has started
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:207 (pumpGesture)
- scenario: Draw with the insert action's pencil kind, cross its drag threshold on a move, then lift beyond the last delivered move. The end context reports the lift position but its trail stops at the last move, and the insert action commits that trail as the pencil samples. A lift that itself crosses the threshold instead gets appended by the deferred wrapper.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/invocationCtx.ts, packages/routing/src/interactions/dispatcher/deferredStart.ts
- size: function
- cause: release sampling only occurs during deferred startup
- confidence: sure

## A nested wheel handler can leave the previous canvas holding the keyboard
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:284 (createDispatchCore.activate)
- scenario: Start with keys on a third canvas. A wheel-enabled inner surface leaves an unmatched wheel to its ancestor, which handles it on the bubble phase. The inner surface's activation wins even when its keyboard channel is off, and the ancestor is barred from activating because the inner surface runs the wheel channel. The ancestor handles the scroll but its keyboard bindings remain inactive.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/wheel.ts
- size: design
- cause: activation uses channel registration instead of the handler that took the wheel
- confidence: likely

## A start that opens a replacement drag and throws erases the replacement's trail
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:320 (invokeAction)
- scenario: A drag invoker dispatches another pointerdown for the same pointer with a different binding, whose ongoing handle starts successfully, then the outer start throws. The catch deletes the replacement's origin, trail and modifier roles. Its subsequent moves report zero drag delta and no accumulated points even though the replacement handle stays in flight.
- evidence: read
- severity: low
- size: function
- cause: failed start deletes facts by slot without checking ownership
- confidence: sure

## A new press can overwrite a drag opened by the old drag's end callback
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:291 (invokeAction)
- scenario: A host starts another programmatic drag on an occupied pointer slot. The old drag's onEnd dispatches a new press for that slot. The outer press then overwrites the new drag's facts before it checks whether the slot was taken. The replacement survives but its delta and trail now start at the outer press.
- evidence: read
- severity: low
- size: function
- cause: slot occupancy is checked after writing gesture facts
- confidence: sure

## Trace subscribers can replace the hand-off taker before the move is delivered
- where: packages/routing/src/interactions/dispatcher/handOff.ts:33 (handOff)
- scenario: A trace subscriber reacts to the hand-off record by canceling the taker and starting another drag for the same pointer. The hand-off then grafts the canceled gesture's trail and skip set onto that replacement and sends it the old move. The replacement should retain its own trail and receive only moves belonging to its press.
- evidence: read
- severity: low
- size: function
- cause: synchronous trace notification precedes completion of the hand-off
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
