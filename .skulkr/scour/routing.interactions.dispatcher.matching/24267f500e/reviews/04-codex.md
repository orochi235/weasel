## A superseded UI control commits with the new control’s dependencies
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:38 (commitPrior)
- scenario: Begin the same action on two targets with different dependency objects. The first handle receives the second target’s deps on auto-commit, although ending the first control directly would give it the deps it started with.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: previous dependency context discarded
- confidence: sure

## Reentrant UI begins leave two handles alive for the same action
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:108 (begin)
- scenario: A control’s commit callback starts the same action again while an outer begin is auto-committing it. Both new controls remain active, and a later begin can commit only the last indexed one. The reentrant handle stays in flight until independently ended or globally canceled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: action ownership assigned after user callbacks
- confidence: sure

## UI-driven ongoing actions lose the descriptor’s active cursor
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:107 (begin)
- scenario: Start an ongoing action with activeCursor set to grabbing and no handle cursor through beginUiOngoing. The in-flight cursor never sees the action’s grabbing cursor, which the action descriptor promises while its handle is in flight.
- evidence: read
- severity: low
- fix:
- size: line
- cause: opening omits action metadata
- confidence: sure

## A dispatcher stays attached to an element replaced behind the same ref
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:142 (useDispatcherIn)
- scenario: A host mounts with a null canvasRef and later renders its canvas, or replaces a keyed canvas with another element using the same ref. The effect depends on the ref object and does not reattach when only its current element changes, so the new element does not receive the pointer listeners.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: effect tracks ref identity instead of element
- confidence: sure

## Synchronous subscription notification can leave a canceled gesture’s owner and listener behind
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:72 (open)
- scenario: A handle subscribes to a store that immediately publishes its current state, and a dispatcher subscriber cancels all in response. The handle has already been inserted, so cancellation takes it, but open then installs the unsubscribe callback and the owner for the now-absent handle. Subsequent cancel-all calls cannot find it to unsubscribe, and phase matching still sees its owner as engaged.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts
- size: function
- cause: subscription callback runs before opening finishes
- confidence: sure

## A keymap can run an over-only binding on a surface that does not hold the keys
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:70 (routeThroughKeymap)
- scenario: Open a keymap with an over-enabled binding, then give another surface keyboard ownership while the pointer remains over the first. The early return routes through the default rank pass, which still includes the open keymap, allowing it to take an input that the keymap rules reserve for the keyboard owner.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default pass still includes open keymap
- confidence: sure

## A keymap’s primary click binding blocks unrelated middle-button drags
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:115 (routeThroughKeymap)
- scenario: Open a keymap with a plain click binding and middle-drag to pan. The router fabricates a matching click from the middle press and suppresses the pan. The pointer recognizer never composes a click from a middle press.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: synthetic click ignores press button
- confidence: sure

## A custom double-click target can make the keymap close before its binding runs
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:122 (routeThroughKeymap)
- scenario: A view reports an ordinary empty body and a separate doubleClick body of kind text, and a tapped keymap binds double-click on kind:text. The first click’s synthetic double-click retains the ordinary body, so the router closes the keymap before the recognizer delivers the double-click with the text body.
- evidence: read
- severity: medium
- fix: packages/gestures/src/recognizer/pressFacts.ts, packages/gestures/src/ui/inputEvent.ts
- size: function
- cause: lookahead drops the double-click classification
- confidence: sure

## An unavailable held binding prevents its key from cascading to an immediate shortcut
- where: packages/routing/src/interactions/dispatcher/predict.ts:18 (bindsInKeymap)
- scenario: In a cascading keymap, bind held H to an action whose eligible rule is false or whose enabled gate declines. A normal key H shortcut exists outside. The rank-only probe reserves the immediate half for held H anyway. When held H is declined, the cascade runs only the held half, and the normal shortcut never runs.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/keymapRoute.ts
- size: function
- cause: reservation tests a spec match without action gates
- confidence: sure

## A disabled binding variant prevents a lower-ranked enabled variant of the same action from running
- where: packages/routing/src/interactions/dispatcher/walk.ts:160 (walk)
- scenario: Bind the same key in two tiers to two parameter variants of a reorder action. At the top of the stack, the higher-ranked forward variant declines and the lower-ranked backward variant could run. The walk marks the action id tried before checking forward, then skips backward without evaluating its distinct params.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deduplication ignores binding-specific params
- confidence: sure

## Prediction names carry actions at stages where dispatch skips them
- where: packages/routing/src/interactions/dispatcher/walk.ts:179 (walk)
- scenario: Give a carry type both an immediate drop action and an ongoing preview action. At enter, a higher-ranked immediate binding is predicted to win, but dispatch skips it and starts the ongoing action. At drop with no existing handle, a higher-ranked ongoing binding likewise shadows the immediate action in prediction only.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: timing filter lives only in invocation
- confidence: sure

## An immediate drop action loses the drop’s client coordinates
- where: packages/routing/src/interactions/dispatcher/inputFacts.ts:174 (carried)
- scenario: Dispatch a drop with client coordinates to an immediate action that uses them to position a DOM affordance. The event carries clientX and clientY, but the action receives only the items, via, and optional world point. Its documented ImmediateParams client coordinates are missing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drop and paste share position-incomplete params
- confidence: sure

## Disabling a surface’s keyboard can leave its registry holding the page keys
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:135 (useDispatcherIn)
- scenario: Canvas A claims keys, canvas B claims them afterward, and B switches to keyboard=false while staying enabled. B removes its keyboard listeners but retains registry B’s place at the top of the key order, so A does not get the keys back and neither canvas handles an ordinary held-scope shortcut.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: key lease ignores keyboard channel enablement
- confidence: sure

## UI start is canceled by a teardown that explicitly keeps UI handles
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:100 (begin)
- scenario: A slider action’s start synchronously triggers a listener rebind, whose teardown calls cancelAll with keepUi=true. An existing slider handle survives that teardown, but a slider starting during it immediately receives cancel and begin returns null.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatcher.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: teardown counter conflates UI and input cancellation
- confidence: sure

## Diagnostic deduplication retains each dynamic claim owner for the lifetime of the module
- where: packages/routing/src/interactions/dispatcher/matcher.ts:127 (reportDeadClaim)
- scenario: In development, dynamically mount and remove affordances with generated owner IDs and produce an unmatched exclusive claim on each. Their owner IDs remain in warnedDeadClaims after all those surfaces are gone, and repeated sessions grow the set without a bound.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level warning cache
- confidence: sure

## Unregistered-action diagnostics retain each stale action ID for the lifetime of the module
- where: packages/routing/src/interactions/dispatcher/walk.ts:198 (reportUnregistered)
- scenario: A dynamic editor repeatedly replaces actions with generated IDs while stale bindings can still be pressed before their contributions are removed. Each distinct missing ID survives in reportedUnregistered after its document and bindings are gone, without a bound even in production.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level warning cache
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/inFlightGestures.ts
packages/routing/src/interactions/dispatcher/inputFacts.ts
packages/routing/src/interactions/dispatcher/invocationCtx.ts
packages/routing/src/interactions/dispatcher/keymapRoute.ts
packages/routing/src/interactions/dispatcher/longPressState.ts
packages/routing/src/interactions/dispatcher/matcher.ts
packages/routing/src/interactions/dispatcher/predicates.ts
packages/routing/src/interactions/dispatcher/predict.ts
packages/routing/src/interactions/dispatcher/ranking.ts
packages/routing/src/interactions/dispatcher/testing/dispatcherStubs.ts
packages/routing/src/interactions/dispatcher/uiOngoing.ts
packages/routing/src/interactions/dispatcher/underPointer.ts
packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
packages/routing/src/interactions/dispatcher/useKeyLease.ts
packages/routing/src/interactions/dispatcher/usePageActions.ts
packages/routing/src/interactions/dispatcher/walk.ts

<!-- done: 16 findings, files read: 16 -->
