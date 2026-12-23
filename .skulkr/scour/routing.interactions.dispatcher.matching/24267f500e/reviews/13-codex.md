## A UI handle can orphan its replacement while subscribing
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:133 (createUiOngoing)
- scenario: A slider action's handle calls its change callback synchronously from subscribe. A dispatcher observer starts the same UI action in response. The inner begin sees no byAction entry for the outer handle, opens its own handle, and registers it. When the outer begin resumes, it overwrites that entry. Both controls stay active, and a later begin only commits the outer one, so the replacement can keep driving an overlapping edit.
- evidence: read
- severity: medium
- size: function
- cause: byAction publication follows a reentrant subscription
- confidence: sure

## resolveAll rereads binding params that the walk already resolved or skipped
- where: packages/routing/src/interactions/dispatcher/walk.ts:306 (passVerdicts)
- scenario: Inspect a shortcut with two matching bindings. The lower binding computes params from the current tool's editable state. Once the higher binding wins, the walk skips the lower thunk, but passVerdicts calls it anyway. The winner's thunk also runs twice. For a thunk that derives a parameter from the current time, the verdict can be filed under a different parameter value from the one the gate tested.
- evidence: read
- severity: medium
- size: function
- cause: verdict projection recomputes candidate identity instead of retaining the walk's result
- confidence: sure

## A keymap's long-press binding steals mouse drags
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:52 (settlesInto)
- scenario: Open a keymap with a longPress binding and no drag binding, then mouse-drag with the hand tool. The router synthesizes a longpress candidate for the buffered primary mouse press and withholds it from the hand tool. pointerRecognizer.press only arms long-press for touch or pen, so the mouse drag is withheld for a gesture that this press cannot produce.
- evidence: read
- severity: medium
- size: function
- cause: synthesized press outcomes ignore the pointer type
- confidence: sure

## An immediate action that passes blocks its alternate modifier-role binding
- where: packages/routing/src/interactions/dispatcher/walk.ts:193 (repeats)
- scenario: Bind one immediate action twice to the same shortcut with the same params and different opts.roles. Give its role Shift on the first binding and Alt on the second, and invoke with Alt held on specs that both admit it. An invoker that returns pass unless the role is active declines the first binding. The walk marks the second binding duplicate even though immediateRunParams would give it the active role and it could handle the shortcut.
- evidence: read
- severity: medium
- size: function
- cause: immediate invocation deduplication ignores binding-specific roles
- confidence: sure

## Hover prediction marks actions shadowed even though hover dispatch runs them
- where: packages/routing/src/interactions/dispatcher/predict.ts:53 (routed)
- scenario: Register two immediate hover actions with matching targets, such as a tooltip update and a hover highlight, then call resolveAll for a move over their shared target. Prediction stops at the first winner and marks the other action shadowed. Dispatcher.hover deliberately continues after each successful invocation, so both actions run on that move. The prediction omits an action before any invoker-specific runtime decline is involved.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/walk.ts, packages/routing/src/interactions/dispatcher/dispatcherApi.ts
- size: design
- cause: prediction uses a single-winner walk for a broadcast input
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
