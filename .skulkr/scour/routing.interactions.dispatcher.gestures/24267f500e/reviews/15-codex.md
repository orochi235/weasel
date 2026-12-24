## Installing a view resolver mid-press reroutes a root drag
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:204 (createDispatchCore)
- scenario: Press while the hook has no views, then add split views while the pointer is held. The press records no resolver, so the next move uses the newly installed resolver's spatial lookup, potentially reaching a view dispatcher while the handle is still on the root dispatcher. The press should stay routed to the root through release.
- evidence: read
- severity: medium
- size: function
- cause: missing pin for the no-resolver case
- confidence: sure

## A start that cancels all leaves the abandoned gesture's facts behind
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:329 (invokeAction)
- scenario: A pointer action's start synchronously calls cancelAll, for example through a host reset. The press's origin and trail were allocated before start, but cancelAll only drops facts for handles already in flight. Both branches that notice the changed ending counter return without dropping those facts. Pointerup finds no handle to clean them, so repeating the sequence with new touch pointer IDs accumulates abandoned records.
- evidence: read
- severity: medium
- size: function
- cause: provisional facts live outside the cancellation sweep
- confidence: sure

## Ending a previous handle can corrupt a drag opened by its end callback
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:292 (invokeAction)
- scenario: A programmatic drag driver dispatches another pointerdown for the same pointer to replace a drag. The old handle's onEnd synchronously opens a drag in that same slot with a different origin. The outer dispatch then replaces its origin and trail before the displaced check, so the nested drag's next move reports a delta from the wrong press. The nested handle should retain its facts.
- evidence: read
- severity: medium
- size: function
- cause: slot ownership checked after mutating facts and invoking start
- confidence: sure

## A trace subscriber can send the hand-off move to an unrelated replacement drag
- where: packages/routing/src/interactions/dispatcher/handOff.ts:33 (handOff)
- scenario: A recorder subscribes to a hand-off trace and synchronously cancels the selected successor and dispatches a new pointerdown in the same slot, as a host can do when changing tools. Trace push calls the subscriber before notePassed and pumpGesture. Those then attach the old trail and skip set to the new drag and feed it the old move. The replacement should begin with its own trail and await its own moves.
- evidence: read
- severity: low
- size: function
- cause: synchronous trace publication between successor selection and delivery
- confidence: sure

## A threshold crossed at release discards the action's hand-off request
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:90 (deferredStart)
- scenario: A thresholded drag's onMove returns 'pass' when its first point falls outside the action's usable region. Crossing the threshold on a pointermove cancels the action and offers the drag onward. Crossing at the same point on pointerup calls that same onMove with the sampled release, discards 'pass', and commits the rejecting action. It should honor the rejection and avoid committing that handle.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/handOff.ts
- size: design
- cause: release-as-move bypasses pass processing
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

<!-- done: 5 findings, files read: 13 -->
