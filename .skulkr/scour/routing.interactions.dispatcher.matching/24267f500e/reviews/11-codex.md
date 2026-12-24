## resolveAll evaluates shadowed binding parameters and can lose the winning verdict
- where: packages/routing/src/interactions/dispatcher/walk.ts:306 (passVerdicts)
- scenario: Resolve a key with a winning binding above another binding whose params thunk reads live tool state. The walk deliberately skips the lower thunk, but verdict construction calls it anyway. It also calls the winner's thunk again, so a thunk allocating a fresh reference-valued param can change duplicate detection between the walk and the returned verdicts.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/ranking.ts
- size: function
- cause: verdict construction recomputes binding parameters
- confidence: sure

## Prediction names container scrolling at an edge where dispatch pans the viewport
- where: packages/routing/src/interactions/dispatcher/walk.ts:254 (walk)
- scenario: Wheel farther down over a scrollable container already at its bottom, with no ancestor container able to scroll. The container.scroll gate accepts because the scroll chain exists. Prediction reports container.scroll as the winner, but its immediate invoker returns pass and dispatch runs the fallback wheel binding. The documented prediction exceptions cover empty ongoing handles and a live handle's onWheel.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/containerScroll.ts, packages/routing/src/interactions/dispatcher/dispatcherApi.ts
- size: design
- cause: prediction treats passing the gate as sufficient for an immediate action to consume input
- confidence: sure

## Carry prediction ignores the handle that already owns the release
- where: packages/routing/src/interactions/dispatcher/predict.ts:47 (routed)
- scenario: An ongoing carry binding opens on enter, and an immediate binding matches the same carried type on drop. resolveOnly for the drop reports the immediate action, while handleInput commits the live carry through pumpCarry and never reaches that binding. The query can determine this from the live carry slot without running the handle.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatcher.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: prediction starts at binding routing and skips deterministic gesture ownership
- confidence: sure

## A UI handle can lose its action slot during subscription
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:125 (createUiOngoing.begin)
- scenario: A slider action returns a handle whose subscribe callback publishes synchronously. A dispatcher subscriber responds once by beginning the same action. The outer handle is already in flight, but its byAction entry has not been installed, so the nested begin leaves it open. The outer begin then overwrites the nested entry. A later begin auto-commits only the outer handle, leaving the nested preview and its subscription in flight.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/inFlightGestures.ts
- size: function
- cause: action ownership is installed after callbacks can reenter begin
- confidence: sure

## A passing immediate binding suppresses another binding with different modifier roles
- where: packages/routing/src/interactions/dispatcher/walk.ts:194 (repeats)
- scenario: Bind a wheel action twice with the same params and different opts.roles. With Shift held, the first binding maps the role to Alt and returns pass because params.roles for that role is false. The second maps it to Shift and would consume the wheel, but the walk marks it duplicate. immediateRunParams computes roles from each binding, so the invocations differ even when their gate params are equal.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/inputFacts.ts
- size: function
- cause: immediate duplicate detection ignores a binding option consumed by the invoker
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
<!-- done: 5 findings, files read: 19 -->
