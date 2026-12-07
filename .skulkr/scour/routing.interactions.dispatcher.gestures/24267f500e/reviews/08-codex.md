## Release-triggered drag skips end when the release move throws
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:66 (onEnd)
- scenario: Release past the threshold before any move crosses it. If the newly started action's onMove throws while processing that release, its onEnd never runs. The dispatcher has already removed the handle, leaving any resources or preview created by start without their cleanup callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release move and end share an unguarded call sequence
- confidence: sure

## Deferred subscription can deliver a move after cancellation
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:55 (onMove)
- scenario: On the threshold-crossing move, the new handle's subscribe synchronously tells the dispatcher that its state changed. A dispatcher subscriber calls cancelAll. The inner handle receives onEnd with cancel, then receives the same threshold-crossing onMove after cleanup. A move that writes a preview can put it back after cancellation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation checked before subscribing only
- confidence: sure

## Adding view routing can move an existing root drag to another dispatcher
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:191 (resolverFor)
- scenario: Begin a drag with no views configured and add views before the pointer comes up. Because routeDown recorded no entry for that pointer, routeAt uses the newly installed resolver and can route the release to a child view. A drag that began on the root must stay pinned there until release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absence of a resolver at press time is not pinned
- confidence: sure

## A throwing start erases a replacement drag's origin and trail
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:295 (invokeAction)
- scenario: An unthresholded start synchronously dispatches a new press in the same pointer slot and then throws. The replacement remains in flight, but the outer catch deletes its facts. The replacement sees zero drag delta on later moves and loses its trail and modifier roles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: start failure unconditionally clears facts for a reusable slot
- confidence: sure

## A subscribe failure can cancel the same handle twice
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:328 (invokeAction)
- scenario: A handle's subscribe calls its listener immediately. A dispatcher subscriber cancels the gesture in that callback, then subscribe throws. The catch calls the already-ended handle's onEnd again and can erase the facts of a replacement opened during cancellation.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/inFlightGestures.ts
- size: function
- cause: subscription failure does not preserve whether the original handle already ended
- confidence: sure

## A hand-off can overwrite a replacement opened by its own end callback
- where: packages/routing/src/interactions/dispatcher/handOff.ts:21 (handOff)
- scenario: A drag returns pass and its onEnd starts a fresh drag in the same pointer slot through handleInput. Since no cancelAll occurred, handOff continues replaying the old press. An ongoing fallback commits the fresh drag to reuse the slot, then takes over using the old drag's origin and trail.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: hand-off checks the global cancellation counter without checking for slot reuse
- confidence: sure

## An ongoing action on a one-shot input stays open without an end event
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:269 (invokeAction)
- scenario: Bind an ongoing action to a click or wheel and return a handle with onEnd. A click opens an ongoing-click slot after pointer release, which never ends that slot. Scroll similarly leaves ongoing-wheel open after scrolling stops. Cleanup runs only if another input reuses the slot or the dispatcher is canceled.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/invokerFit.ts
- size: function
- cause: ongoing invokers are admitted for inputs with no matching end
- confidence: sure

## Cascaded dispatch traces omit candidates the keymap already tried
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:159 (route)
- scenario: A cascading keymap binds a key to a disabled action and an ambient binding for the same key handles it. The trace includes the ambient winner and omits the matched keymap binding and its refusal, although both were walked for that input.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts, packages/routing/src/interactions/dispatcher/predict.ts, packages/routing/src/interactions/dispatcher/dispatchRecord.ts
- size: design
- cause: only the final pass supplies the single dispatch record
- confidence: sure

## A cascading keymap can invoke the same action twice on one input
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:149 (route)
- scenario: A cascading keymap and an ambient binding both route the same key to the same action. If the keymap invocation returns pass, the ambient pass can call the same action again with different binding params, despite the once-per-input walk contract.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/walk.ts, packages/routing/src/interactions/dispatcher/predict.ts
- size: function
- cause: each keymap pass starts a fresh action deduplication set
- confidence: sure

## Prediction reports a binding as the winner of an already-held key
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:205 (resolveOnly)
- scenario: Hold an ongoing key binding and ask resolveOnly about a second keyHeld down with the same physical code. Prediction ranks the event and can name a different action if the tool has changed. Actual dispatch short-circuits as handled and invokes no action, even if the original binding was removed.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/predict.ts
- size: function
- cause: prediction bypasses the held-key guard
- confidence: sure

## Stopping one dispatcher watch silences another using the same callback
- where: packages/routing/src/interactions/dispatcher/dispatcherWatch.ts:17 (sync)
- scenario: Create two watches with the same redraw function and sync both to the same dispatcher. The dispatcher's emitter deduplicates the function. Stopping either watch unsubscribes the shared function, leaving the other watch silent even if it syncs to that dispatcher again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: subscriptions share a listener identity across watch instances
- confidence: sure

## A zero-capacity trace notifies for entries it discarded
- where: packages/routing/src/interactions/dispatcher/dispatchTrace.ts:58 (createTraceRing)
- scenario: Subscribe to a recording ring with limit zero and push an entry. The listener fires even though the push discarded the entry and since returns no entries. The subscription contract says it hears kept pushes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: notification follows immediate eviction
- confidence: sure

## Nested input changes the view dependencies of the outer input
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:207 (createDispatchCore)
- scenario: A hover action in view A synchronously dispatches another coordinate event in view B through the same surface. When the outer hover walk reaches its next action, its context still says A, but the dependency wrapper reads B's overlay. An action can update B's selection using a hover point from A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: view-dependent lookups close over the mutable route rather than the input's view
- confidence: sure

## Removing a pinned view can send its release to an unrelated view
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:227 (routeAt)
- scenario: Start a drag in a child view, unmount that view while dragging, and release above another child view. The viewport resolver discards its pin and hit-tests again, so routeAt sends release to the second child. The dispatcher options promise root fallback when the original view has no live record.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/viewports/viewResolver.ts
- size: function
- cause: the core retains the original resolver but accepts a new hit when the pinned view disappears
- confidence: sure

## A deferred drag survives a failed handle subscription
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:55 (onMove)
- scenario: An ongoing action's subscribe throws at startup. Without a threshold, invokeAction removes and cancels the handle. With a threshold, the same throw surfaces as a move error, leaving the handle running and its redraw subscription uninstalled. Subsequent moves skip subscription setup and still reach the handle.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: deferred subscription bypasses the normal startup failure cleanup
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

<!-- done: 15 findings, files read: 12 -->
