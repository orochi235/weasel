## A passing action can trigger an unrelated disabled-action message
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:121 (route)
- scenario: A keyboard shortcut first reaches a disabled action, then reaches an enabled fallback whose immediate invoker returns `'pass'`. The dispatcher reports the first action's disabled reason even though the fallback also reached its invoker. The refusal callback is documented for keys where every reached action refused at the enabled gate.
- evidence: read
- severity: low
- fix:
- size: function
- cause: checks the routing outcome without checking how the other attempts ended
- confidence: sure

## Drag hand-off loses the tapped keymap that owned the press
- where: packages/routing/src/interactions/dispatcher/handOff.ts:21 (handOff)
- scenario: Tap a leader that opens a keymap with two ranked drag bindings. The first starts and later returns `'pass'`. The initial handled press settles and closes the tapped keymap. The hand-off reuses `keymapPass: 'only'` but ranks against the now-closed stack, so the second drag never gets the press. The same failure occurs when a keymap drag's deferred start declines.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: design
- cause: stored the keymap pass without storing the keymap it refers to
- confidence: sure

## A passing drag can open a replacement after its end callback cancels the dispatcher
- where: packages/routing/src/interactions/dispatcher/handOff.ts:17 (handOff)
- scenario: A drag returns `'pass'` and its cancellation callback switches tools via a host that calls `cancelAll`. After the callback returns, hand-off ranks the old press and starts another drag from it. The canceled input can now leave a new preview and handle in flight.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replay proceeds across a cancel-all triggered during endPassed
- confidence: sure

## Canceling from a deferred handle's subscription leaves the subscription live
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:22 (deferredStart)
- scenario: A thresholded drag starts a handle whose subscriber registration emits its initial preview synchronously. A dispatcher subscriber calls `cancelAll` in response. The wrapper's unsubscribe removes the pending listener entry before the inner subscribe returns, then `hear` inserts the returned cleanup back into the map. The inner listener stays registered, and the move that crossed the threshold still reaches the canceled handle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription cleanup and move delivery assume registration cannot end the drag
- confidence: sure

## Wheel pumping can call a handle after it has ended
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:167 (pumpGesture)
- scenario: Two gestures are active. The newest gesture's wheel callback cancels both, then returns void to let normal wheel bindings run. The older gesture still receives the wheel from the snapshot and can mutate ended state or claim the event, suppressing ordinary wheel routing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snapshot iteration without a liveness check
- confidence: sure

## An older drag's passing move can cancel its replacement
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:161 (pumpGesture)
- scenario: A drag callback synchronously cancels the dispatcher and dispatches a fresh drag for the same pointer ID, then returns `'pass'`. The old move sees a press under the reused slot, so hand-off cancels the newly opened handle and replays its press with the old move. The pass belongs to the handle that received the move.
- evidence: read
- severity: low
- fix:
- size: line
- cause: trusts slot membership without checking handle identity
- confidence: sure

## A reentrant start can overwrite another ongoing handle
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:317 (invokeAction)
- scenario: An ongoing action's synchronous start callback dispatches another drag on the same pointer before returning its own handle. The nested start installs a handle in the slot. The outer start then overwrites it. Only the outer handle gets the eventual release, so the nested handle's cleanup and preview rollback never run.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slot ownership can change during start
- confidence: sure

## A nested dispatch changes the outer dispatch's view and coordinate mapping
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:98 (handleInput)
- scenario: A manually hosted dispatcher handles a drag in a view with a custom client-to-local mapping. Its first move returns `'pass'` after synchronously dispatching another input on the same dispatcher with a different view or mapping. The fallback's start and replayed move inherit the nested input's view and mapping, even though binding ranking still receives the outer view's context.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-input routing fields are overwritten and never restored
- confidence: sure

## The outer surface can consume a wheel meant for a surface inside a shadow root
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:152 (landedNestedIn)
- scenario: An outer dispatcher contains a custom element with an open shadow root and its own dispatcher inside. Wheel over the inner dispatcher retargets to the shadow host for the outer capture listener. Walking parent elements from that host misses the inner surface, so the outer binding can consume the wheel before it reaches the inner listener and activate the wrong scope.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: surface lookup uses the retargeted event target instead of the composed event path
- confidence: sure

## Releasing past the drag threshold can discard an otherwise valid drag
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:177 (pumpGesture)
- scenario: With a binding threshold of 8px, a quick drag's last move arrives 6px from the press and its release arrives 12px away. The recognizer sends pointerup with the final coordinates, but only pointermove can start the deferred handle. The release commits an empty wrapper and an insert action, for example, never runs.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/deferredStart.ts, packages/routing/src/interactions/dispatcher/handOff.ts
- size: design
- cause: threshold checked only on move, even when release supplies the first qualifying sample
- confidence: sure

## Replacing the view resolver abandons existing pointer pins
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:218 (createDispatchCore)
- scenario: A multi-view host replaces its resolver when the panel layout changes, while a drag started in view A is still held. The new resolver has no entry for that pointer. A move and release now over view B route there, leaving view A's handle in flight. Release also calls end on the new resolver and leaves the pin registered on the old resolver.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move and release consult the latest resolver instead of the resolver that pinned the pointer
- confidence: sure

## A wheel claimed by a running drag is predicted to fire an ordinary wheel binding
- where: packages/routing/src/interactions/dispatcher/dispatcherApi.ts:200 (Dispatcher.resolveOnly)
- scenario: A live drag claims the wheel in `onWheel`, and the surface also binds wheel to zoom. The prediction shows zoom as the winner, while live dispatch consumes the wheel before it ranks candidates. The public prediction contract lists an empty start as a divergence and promises a prediction of the dispatched event.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatcher.ts, packages/routing/src/interactions/dispatcher/predict.ts
- size: design
- cause: prediction only walks bindings and cannot see runtime wheel claims
- confidence: sure

## A wheel consumed by a gesture produces no dispatch trace
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:103 (handleInput)
- scenario: Watch the dispatch trace while a handle claims the wheel during a drag. The event returns handled before `route` pushes a record. Devtools therefore has no entry showing why the wheel did not pan or zoom, even though the trace promises a record per resolved input.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatchRecord.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: design
- cause: trace emission covers binding walks only
- confidence: sure

## Input-only cancellation can cancel a UI action as it starts
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:126 (endAllGestures)
- scenario: A slider starts an ongoing UI action whose start callback synchronously rewires the host's input listeners. Teardown calls `cancelAll('cancel', { keepUi: true })`. Even with no input handles to end, the shared ending counter changes, so `beginUiOngoing` cancels the returned handle and the slider cannot update it. A UI handle already registered would have survived the same teardown.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatcher.ts, packages/routing/src/interactions/dispatcher/uiOngoing.ts
- size: design
- cause: input-only teardown invalidates in-progress UI starts through a shared counter
- confidence: sure

## A non-finite trace limit can make recording unbounded
- where: packages/routing/src/interactions/dispatcher/dispatchTrace.ts:52 (createTraceRing)
- scenario: A diagnostic host passes a trace size read from numeric configuration, such as `Number('auto')` or `Infinity`. The trace retains every record while watched, so a long session continually increases memory usage despite the rolling-buffer contract.
- evidence: read
- severity: low
- fix:
- size: line
- cause: limit is used without checking that it is finite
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
