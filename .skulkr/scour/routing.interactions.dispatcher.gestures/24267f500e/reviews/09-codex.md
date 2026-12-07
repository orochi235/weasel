## A deferred drag can skip its end callback when the release crosses the threshold

- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:66 (onEnd)
- scenario: A press ends past the threshold without an intervening move. A newly started handle's first onMove throws after start has allocated a preview or opened a transaction. The release has already removed the wrapper from flight, and the throw jumps past the inner onEnd. The ordinary move path catches move errors and still delivers the eventual end.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/deferredStart.ts
- size: function
- cause: release-time move and end share an exception boundary
- confidence: sure

## A synchronous subscription cancellation can deliver a move after end

- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:55 (onMove)
- scenario: When a drag crosses its threshold, the inner handle's subscribe synchronously emits. A dispatcher subscriber calls cancelAll, so the inner onEnd frees its preview or transaction. After hear returns, the crossing move still reaches inner.onMove and can recreate the preview or write through the closed transaction.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/deferredStart.ts
- size: line
- cause: termination is checked before subscribing but never after
- confidence: sure

## A throwing start or subscription can erase a replacement drag's origin and trail

- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:295 (invokeAction)
- scenario: A custom start cancels the dispatcher, dispatches a replacement press for the same pointer, then throws. The catch drops the replacement's facts by slot while its handle stays in flight, so subsequent moves lose the original delta, samples, and modifier roles. The subscribe catch at line 328 has the same issue if a synchronous notification replaces the slot before subscribe throws.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: exception cleanup identifies the gesture by slot alone
- confidence: sure

## Adding view routing during a held drag can strand the root handle

- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:192 (resolverFor)
- scenario: Start a root drag on a surface with no views. While it is held, enable split views on that surface with the same root dispatcher. The pointer has no pinnedBy entry, so its next move and release use the new resolver and can land on a panel's dispatcher. The root drag misses the release and stays in flight. A pointer that went down without a resolver should stay on the root through release.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatchCore.ts
- size: function
- cause: unpinned pointers and pointers pinned to the root without a resolver share the same state
- confidence: sure

## The dispatch trace drops failed keymap candidates before a fallback

- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:159 (route)
- scenario: With a cascading keymap open, press a key whose keymap action returns a disabled reason and whose ordinary binding fires. Both passes run, but the trace shows only the ordinary binding. The keymap action and its refusal are absent from the record that promises every matching binding and what each walk did.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatchRecord.ts, packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts
- size: design
- cause: trace projection discards all but the final keymap pass
- confidence: sure

## A deferred action can start twice when its start synchronously pumps a move

- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:38 (begin)
- scenario: A thresholded action adjusts a viewport during start and synchronously repeats the held pointer so the drag sees the new geometry. The wrapper is already in flight, but inner has yet to be assigned. The repeated move can call start again, overwriting one of the returned handles with no end callback, or recurse if every start does the same.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/deferredStart.ts
- size: function
- cause: a start in progress is indistinguishable from a start still waiting for the threshold
- confidence: sure

## Cancel-all inside an empty start can still start the next action

- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:305 (invokeAction)
- scenario: The first drag candidate calls cancelAll during start and returns an empty handle, such as after changing modes and closing the current interaction. The empty-handle branch returns before comparing the teardown counter, so the old press is offered to the next candidate, which starts a new handle after teardown.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: fall-through is decided before checking teardown
- confidence: sure

## Hand-off can replace a fresh drag opened by the passer's end callback

- where: packages/routing/src/interactions/dispatcher/handOff.ts:20 (handOff)
- scenario: A drag passes on a move. Its cancellation callback synchronously starts a different drag in the same pointer slot without calling cancelAll. Hand-off only checks the cancel-all counter and replays the old press. A fallback ongoing action commits the replacement as part of opening the old slot, then takes the old move. The replacement should keep its slot.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/handOff.ts
- size: function
- cause: teardown counter does not detect slot reuse
- confidence: sure

## A nested input can give an outer binding another view's dependencies

- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:207 (createDispatchCore)
- scenario: An immediate candidate in panel A synchronously dispatches a coordinate-bearing event in panel B on the same surface, then returns pass. The outer walk resumes with viewId A, but its registry overlay still calls target() against the core's new routedId B. A fallback declaring the camera or selection dep can act on panel B while receiving panel A's input.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatchCore.ts
- size: function
- cause: per-input context stores the view ID but dependency and rule lookups follow mutable routing state
- confidence: sure

## A deferred subscription failure leaves the drag live and drops its first move

- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:55 (onMove)
- scenario: A thresholded action returns a handle whose subscribe throws. The throw skips the crossing move and is logged as a move error by pumpGesture. The initialized inner handle stays in flight and may later commit, but its asynchronous preview changes never trigger the dispatcher's redraw subscription. The same handle without a threshold is canceled on subscription failure.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: deferred subscription setup runs inside the move error boundary
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/deferredStart.ts
packages/routing/src/interactions/dispatcher/dispatchCore.ts
packages/routing/src/interactions/dispatcher/dispatchRecord.ts
packages/routing/src/interactions/dispatcher/dispatchTrace.ts
packages/routing/src/interactions/dispatcher/dispatcher.ts
packages/routing/src/interactions/dispatcher/dispatcherApi.ts
packages/routing/src/interactions/dispatcher/dispatcherWatch.ts
packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts
packages/routing/src/interactions/dispatcher/gestureFacts.ts
packages/routing/src/interactions/dispatcher/gestureIds.ts
packages/routing/src/interactions/dispatcher/gestureRun.ts
packages/routing/src/interactions/dispatcher/handOff.ts

<!-- done: 10 findings, files read: 12 -->
