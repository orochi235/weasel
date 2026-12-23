## Adding view routing during a root drag can reroute the held pointer
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:204 (createDispatchCore)
- scenario: A host starts a drag without views and enables pane routing before release. The next move or release uses the new resolver with no active pin and can hit a pane's dispatcher, leaving the root action without its end. The press should stay routed to the root.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: an absent resolver at press is indistinguishable from an unpinned pointer
- confidence: likely

## An ongoing action bound to a one-shot input stays in flight after the input is over
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:291 (invokeAction)
- scenario: Bind an ongoing action with an end callback to an ordinary click and click once. The handle stays under ongoing-click and its end callback does not run when the click completes. A second click commits the previous invocation and leaves its own handle behind. The binding should be rejected or the handle ended for that click.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/invokerFit.ts
- size: design
- cause: one-shot inputs admit handles that have no completion event
- confidence: sure

## A canceled start leaves its unregistered drag facts behind
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:337 (invokeAction)
- scenario: An ongoing start calls cancelAll to tear down its dispatcher and then returns a handle with cleanup. The handle's cleanup runs, but cancelAll only drops facts for already registered handles and the displaced-start path never drops the pending press facts. Touch presses with fresh pointer IDs can accumulate those facts for the life of the dispatcher. A canceled start should release its own facts even if it never opened a handle.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: facts are published before the start is registered and have no cleanup on cancellation
- confidence: sure

## A throwing start can erase the drag it opened reentrantly
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:320 (invokeAction)
- scenario: A start delegates to a nested handleInput for the same pointer, with a different context selecting another drag action, then throws during cleanup. The nested drag is in flight, but the outer catch deletes its origin, modifier roles, and trail. Its next move starts at the current point with zero delta. The nested action should keep its own drag facts.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: failure cleanup drops facts by slot without checking who owns them
- confidence: sure

## A replacement press overwrites the facts of a drag opened by the previous drag's end callback
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:291 (invokeAction)
- scenario: A programmatic press replaces a drag for the same pointer. The old handle's onEnd dispatches a fresh press for that pointer and opens a new handle. The original replacement then writes its own press facts over the new handle's facts before noticing the occupied slot. The nested handle keeps its slot but receives the wrong origin and trail. The nested handle should keep both its slot and its facts.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: replacement writes facts after an end callback without rechecking the slot
- confidence: sure

## Deferred subscription failure cancels a drag at the original press
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:313 (invokeAction)
- scenario: Drag well past an action's threshold and let its handle's subscribe throw. Its cancel callback receives a pointerdown-shaped context with the initial coordinates, zero delta and no trail, although cancellation happened at the crossing move. Cleanup that reads the last drag position receives the press instead.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/deferredStart.ts
- size: function
- cause: deferred error handler closes over the press event
- confidence: sure

## A trace subscriber can redirect the hand-off move into an unrelated drag
- where: packages/routing/src/interactions/dispatcher/handOff.ts:33 (handOff)
- scenario: A trace watcher sees a drag hand-off record and reacts by canceling the winner and starting another drag in the same pointer slot. After the watcher returns, handOff adds the old drag's skipped actions and trail to the fresh drag and feeds it the old move. The replacement should keep its own trail and receive only its own input.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: synchronous trace publication precedes slot-based hand-off bookkeeping
- confidence: sure

## Pencil inserts can omit the last segment to the release point
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:207 (pumpGesture)
- scenario: Draw a pencil stroke beyond the insert threshold and release at a point different from the last delivered pointermove. The normal pointerup path updates the end context's world point but leaves drag.points ending at the last move. The insert action commits pencil samples from that trail, so it loses the last segment. The release should be represented in the trail, as it is when the release itself first crosses the deferred threshold.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/invocationCtx.ts, packages/routing/src/interactions/dispatcher/deferredStart.ts
- size: function
- cause: release-point sampling is restricted to the deferred-start branch
- confidence: sure

## A deferred action turns a reentrant release into a cancellation
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:66 (deferredStart)
- scenario: A programmatic drag crosses its threshold and its start synchronously dispatches that pointer's release before returning a handle. The wrapper receives onEnd with commit while starting, saves only the context, then calls the returned handle's onEnd with cancel. The same release after start returns commits, and the reentrant release should preserve that reason.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: the pending end stores its context without its reason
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

<!-- done: 9 findings, files read: 13 -->
