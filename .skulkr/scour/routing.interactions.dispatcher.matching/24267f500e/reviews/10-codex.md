## Candidate resolution evaluates params thunks after the walk intentionally skips them
- where: packages/routing/src/interactions/dispatcher/walk.ts:306 (passVerdicts)
- scenario: Put a thunk-param fallback behind an enabled binding for the same key and call resolveAll with default options. The walk skips the fallback thunk, but verdict generation calls it anyway. A winning binding's thunk is also called again, so the params used to group verdicts can differ from the params used to gate the action.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/ranking.ts
- size: function
- cause: verdict generation resolves params independently
- confidence: sure

## Multitouch release is predicted to start a new action
- where: packages/routing/src/interactions/dispatcher/predict.ts:48 (routed)
- scenario: Ask resolveOnly about the two-finger multitouch event with end set to commit that the recognizer emits on lift. With a two-finger binding, prediction reports a fresh winner and asks its enabled gate. The real dispatcher sends the event only to its termination path, including when the opening gesture found no handle.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: prediction enters the binding walk for a terminal event
- confidence: sure

## A synchronous UI handle subscription can orphan a second handle for the same action
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:132 (begin)
- scenario: A UI action's handle synchronously publishes its initial state from subscribe. A dispatcher subscriber reacts by beginning the same action once. The nested begin sees no byAction entry yet and opens its own handle. When the outer subscribe returns, its begin overwrites the nested entry. The next begin auto-commits only the outer handle and leaves the nested edit and subscription in flight.
- evidence: read
- severity: medium
- size: function
- cause: action ownership is registered after synchronous subscription callbacks
- confidence: sure

## A registry keeps the keys after its last surface disappears without unmounting its dispatcher
- where: packages/routing/src/interactions/dispatcher/useKeyLease.ts:16 (useKeyLease)
- scenario: Press a canvas to give its registry the keys, then hide its element conditionally while leaving the hook mounted and enabled. The attach effect changes surfaces, but the lease effect depends on the stable ref object and does not release the registry. The previously used canvas on another registry cannot receive normal keys until it is activated again.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: function
- cause: lease tracks ref identity and ignores committed element removal
- confidence: sure

## Wrong-stage carry candidates are labeled shadowed even when no action won
- where: packages/routing/src/interactions/dispatcher/walk.ts:319 (passVerdicts)
- scenario: Bind an immediate action to carry and resolve a matching carry enter with evaluateShadowed enabled. The walk correctly passes the action because it can only run on drop, but resolveAll labels it shadowed even when it is the only candidate. The same label is returned for an ongoing hover binding that cannot fire. The option promises that shadowed means a candidate would have fired if a higher one had not won.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatcherApi.ts
- size: design
- cause: candidate verdict conversion drops invoker fit outcomes
- confidence: sure

## Ongoing drop and paste bindings accept payloads their invoker cannot read
- where: packages/routing/src/interactions/dispatcher/invocationCtx.ts:188 (buildInvocationCtx)
- scenario: Bind an ongoing action to an image drop or text paste. The ingestion event carries the items and enabled can inspect them, but start receives neither the items nor the arrival type in InvocationCtx. The action can consume the binding without any supported way to read the dropped file or pasted text. The invocation needs to carry the payload, or the binding must reject this combination.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/invoker.ts, packages/routing/src/interactions/dispatcher/invokerFit.ts
- size: design
- cause: only immediate arrival invocations carry ingest items
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/inFlightGestures.ts
packages/routing/src/interactions/dispatcher/inputFacts.ts
packages/routing/src/interactions/dispatcher/invocationCtx.ts
packages/routing/src/interactions/dispatcher/invokerFit.ts
packages/routing/src/interactions/dispatcher/keymapRoute.ts
packages/routing/src/interactions/dispatcher/longPressState.ts
packages/routing/src/interactions/dispatcher/matcher.ts
packages/routing/src/interactions/dispatcher/predicates.ts
packages/routing/src/interactions/dispatcher/predict.ts
packages/routing/src/interactions/dispatcher/pressOpens.ts
packages/routing/src/interactions/dispatcher/ranking.ts
packages/routing/src/interactions/dispatcher/testing/dispatcherStubs.ts
packages/routing/src/interactions/dispatcher/trackDispatchers.ts
packages/routing/src/interactions/dispatcher/uiOngoing.ts
packages/routing/src/interactions/dispatcher/underPointer.ts
packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
packages/routing/src/interactions/dispatcher/useKeyLease.ts
packages/routing/src/interactions/dispatcher/usePageActions.ts
packages/routing/src/interactions/dispatcher/walk.ts

<!-- done: 6 findings, files read: 19 -->
