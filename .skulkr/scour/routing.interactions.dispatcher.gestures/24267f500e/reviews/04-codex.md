## A deferred drag can leak its handle subscription when subscribing cancels the drag
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:22 (deferredStart)
- scenario: A thresholded action returns a handle whose subscribe immediately publishes its initial state. A dispatcher subscriber reacts by calling cancelAll. Teardown removes the deferred listener before the inner subscribe returns, but hear then adds that listener back with the returned cleanup. The external source stays subscribed after cancellation, and the crossing move can still reach the ended handle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription installed after synchronous teardown
- confidence: sure

## An outer dispatcher can take a wheel before a nested shadow surface sees it
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:152 (landedNestedIn)
- scenario: Mount a zoomable surface inside an open shadow root under another zoomable surface. Wheel over the inner surface. The outer capture listener sees the retargeted shadow host and finds only its own surface, so it can zoom and stop propagation before the inner surface gets its first chance to handle the wheel.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: closest-surface lookup uses retargeted DOM ancestry
- confidence: sure

## A key can report a disabled action after another action was enabled and passed
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:121 (route)
- scenario: Bind one key to a disabled higher-ranked command and to an enabled fallback whose immediate invoker returns pass. The key is unhandled and refused announces the first command's disabled reason. The refusal callback is documented for keys whose reached actions all refused via enabled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unhandled outcome treated as unanimous refusal
- confidence: sure

## A drag that hands off after a one-shot keymap closes loses its fallback
- where: packages/routing/src/interactions/dispatcher/handOff.ts:20 (handOff)
- scenario: Open a one-shot keymap with two actions matching the same drag. The first takes the press, closing the keymap through inputSeen, then returns pass on a later move. Handoff replays the only pass against the current stack. The closed keymap's second action is absent, so the drag ends instead of reaching its original fallback.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: design
- cause: saved pass selector without the selected keymap
- confidence: sure

## A passing drag can reopen after its cancellation callback cancels all gestures
- where: packages/routing/src/interactions/dispatcher/handOff.ts:17 (handOff)
- scenario: The current drag returns pass, then its onEnd cancels all gestures as part of changing tools. endPassed returns the press anyway, and handOff opens a fallback after cancelAll has completed. The outgoing gesture survives teardown as a new handle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handoff ignores teardown during the passing handle's onEnd
- confidence: sure

## A wheel can call handles canceled by an earlier wheel callback
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:167 (pumpGesture)
- scenario: A drag and a held-key action both provide onWheel. The newer handle calls cancelAll and returns false to leave the wheel unclaimed. The loop still calls the older handle from its snapshot, after that handle's onEnd has run. It can update disposed state or consume the wheel and suppress the normal wheel binding.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snapshot iteration omits liveness check
- confidence: sure

## A canceled deferred start can take a replacement drag out of flight when it throws
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:292 (invokeAction)
- scenario: When the threshold is crossed, the action's start cancels the dispatcher, synchronously starts a replacement drag for the same pointer, then throws. The old wrapper's error handler ends by gesture id and cancels the replacement handle. The failed start should clean up only its own handle.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/deferredStart.ts
- size: function
- cause: stale error handler tears down a reused slot
- confidence: sure

## A drag start can overwrite a live handle opened by a reentrant dispatch
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:317 (invokeAction)
- scenario: An action's start forwards a synthesized drag press for the same pointer to the dispatcher, and a different binding starts a handle in that slot. The outer start returns and open overwrites the nested handle without calling its onEnd. Any preview or transaction that nested handle opened stays live.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slot checked before invoking caller code
- confidence: sure

## Resolving a predictably misbound hover reports an action that cannot run
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:169 (createDispatcher)
- scenario: Register an ongoing action on a hover binding and ask resolveOnly about a matching hover. The query reports it as the winner while handleInput refuses it as misbound before invoking anything. A hover cursor driven by the prediction can advertise that action even though the dispatcher can already determine it will refuse it.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/predict.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: prediction bypasses structural timing validation
- confidence: sure

## An invalid trace capacity removes the rolling buffer's memory bound
- where: packages/routing/src/interactions/dispatcher/dispatchTrace.ts:52 (createTraceRing)
- scenario: A host passes Number(envValue) as the requested trace capacity and the value is missing or malformed, producing NaN. Once recording is enabled, every push remains in the buffer because entries.length > NaN is always false. A rolling trace should validate the capacity or preserve a finite bound.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unvalidated capacity
- confidence: sure

## A nested dispatch changes the outer dispatch's invocation view
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:98 (handleInput)
- scenario: A host shares one dispatcher between two routed views. A higher-ranked wheel action in view A forwards a synthetic input to view B on that dispatcher and then returns pass. The fallback still ranks using A's context, but its invocation receives B's viewId because the nested call overwrote the route state. Any modifier-role platform or coordinate mapping changed by the nested call similarly persists for the outer dispatch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-input route state is shared across recursive calls
- confidence: sure

## A keymap cascade records a failed dispatch before the same input succeeds
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:120 (route)
- scenario: With a cascading keymap open, press a key that has no binding in the keymap and has a working ambient binding. The trace publishes an unhandled record from the only pass and a handled record from the none pass for the same InputEvent. The trace contract promises one record per resolved input, so a watcher counting unhandled inputs sees a failure for a key that was handled.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatchRecord.ts
- size: design
- cause: trace emitted per routing pass
- confidence: sure

## Misbinding warning keys accumulate after actions are removed
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:226 (reportMisbound)
- scenario: A long-lived editor opens and closes documents with document-scoped extension action IDs. When an extension mistakenly registers an ongoing hover action, hovering stores its ID in the module-global warning set. Repeating with fresh action IDs retains each string after registry removal and dispatcher teardown. The diagnostic cache can grow without a bound.
- evidence: read
- severity: low
- fix:
- size: function
- cause: process-lifetime warning deduplication by arbitrary action ID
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

<!-- done: 13 findings, files read: 12 -->
