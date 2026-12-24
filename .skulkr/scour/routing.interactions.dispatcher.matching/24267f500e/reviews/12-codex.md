## Reentering begin from subscribe leaves two UI handles for one action
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:128 (createUiOngoing.begin)
- scenario: An ongoing action's handle subscription calls its listener immediately. A dispatcher subscriber starts that same action once in response. The outer begin has opened its handle but has yet to publish it to byAction, so the inner begin opens a second handle. The outer begin then overwrites the inner handle's byAction entry. Subsequent scrubs auto-commit only the outer handle, leaving the inner preview live.
- evidence: read
- severity: medium
- size: function
- cause: ownership published after reentrant subscription
- confidence: sure

## Immediate fallback bindings with different modifier roles are skipped
- where: packages/routing/src/interactions/dispatcher/walk.ts:191 (repeats)
- scenario: Two matching bindings point at the same immediate action with equal params and different opts.roles. On Shift-click the first maps a role to Alt and the second maps it to Shift. The action reads params.roles and returns 'pass' when the role is false. The second binding would run with the role true, but the walk marks it duplicate without invoking it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/inputFacts.ts
- size: function
- cause: invocation deduplication ignores immediate modifier roles
- confidence: sure

## Resolve-all calls params thunks that the walk deliberately skips
- where: packages/routing/src/interactions/dispatcher/walk.ts:306 (passVerdicts)
- scenario: An enabled binding wins and a lower matching binding reads live tool options through a params thunk. With default resolveAll options the walk correctly leaves the lower thunk unread, then passVerdicts calls it anyway. The winner's thunk is also called again, so the verdict's duplicate grouping can use a different snapshot from the one the gate received.
- evidence: read
- severity: low
- size: function
- cause: verdict construction resolves params again
- confidence: sure

## Predicting Escape during a gesture always takes the keymap-close branch
- where: packages/routing/src/interactions/dispatcher/predict.ts:63 (routed)
- scenario: Open a keymap, start a gesture, and resolve plain Escape with an enabled outside binding that cancels the gesture. Dispatch runs the binding, sees that the gesture ended, and spends Escape without closing the keymap. Prediction uses a constant busy answer for both engagement checks, so its routing takes the close branch even though its walk predicted the outside cancellation.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/keymapRoute.ts
- size: design
- cause: prediction uses the pre-invocation snapshot for the post-invocation check
- confidence: sure

## Resolve-all reports an unopposed wrong-stage action as outranked
- where: packages/routing/src/interactions/dispatcher/walk.ts:320 (passVerdicts)
- scenario: A carry enters with only an immediate carry binding. The walk correctly passes it because the immediate action runs on drop. Resolve-all calls it shadowed even with no other binding and no winner. The same false verdict appears for an ongoing hover binding that the walk rejects as misbound.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatcherApi.ts
- size: design
- cause: candidate verdicts collapse invocation rejection into shadowing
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
