## A replacement UI gesture commits the old handle with the new caller's dependencies
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:38 (commitPrior)
- scenario: Two controls begin the same action on a shared dispatcher with different dependency bags, such as distinct document targets. Starting the second calls the first handle's commit callback with the second document's dependencies. Calling end directly would use the first control's original dependencies.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: prior UI gesture stores only its gesture ID
- confidence: sure

## Reentrant UI starts orphan a live handle for the same action
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:108 (begin)
- scenario: An action's start callback synchronously starts the same action again, for example through a store subscriber that opens a replacement control. The nested start registers its handle before the outer start returns. Both handles then stay in flight and the outer call overwrites the by-action index. A subsequent begin commits only the indexed handle, leaving the other active.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-action ownership is established after invoking user callbacks
- confidence: sure

## A UI start can survive cancellation during the prior handle's commit
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:85 (begin)
- scenario: Beginning a second scrub auto-commits the first. If that commit synchronously switches tools and calls cancelAll, the second begin snapshots the ending counter afterward, starts a handle, and leaves it in flight after the cancellation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation guard starts after auto-commit
- confidence: sure

## An ineligible keymap binding can reserve a press and suppress a working drag
- where: packages/routing/src/interactions/dispatcher/predict.ts:18 (bindsInKeymap)
- scenario: Open a keymap with a click binding whose action's eligibility rule is false. Press and drag where it would match. The input never reaches the normal drag binding because the keymap reserves the press based on an ordered match that its actual walk would discard. A binding whose action has been unregistered has the same effect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keymap reservation checks raw matches before action lookup and eligibility
- confidence: sure

## A synchronous handle subscription can leave a listener and engaged owner behind after cancellation
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:72 (open)
- scenario: A handle's subscribe implementation registers its listener and immediately sends the initial snapshot. A dispatcher subscriber reacts by calling cancelAll. The handle is visible to cancelAll, but its unsubscribe callback and owner have yet to be stored. When subscribe returns, open writes both records back for a handle that is already gone. The source remains subscribed and the missing handle still affects phase matching.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: subscription permits reentry before registration is complete
- confidence: sure

## A click-only keymap can block middle-button panning
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:115 (routeThroughKeymap)
- scenario: Open a keymap with an unmodified click binding, then try to pan by dragging with the middle button. The synthetic click probe matches because the click matcher ignores pointerButton, so the real middle drag is withheld. That button can never produce the click the router reserved it for.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: press reservation probes impossible outcomes for nonprimary buttons
- confidence: sure

## Double-click keymap reservation tests the single-click body
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:122 (routeThroughKeymap)
- scenario: A host classifies single clicks on a grouped shape as the outer group and double clicks as the child. A tapped keymap binds doubleClick to the child's body kind. The first click is tested as if the double click would also hit the group, so the keymap closes before the second click can fire its child binding.
- evidence: read
- severity: medium
- fix: packages/gestures/src/recognizer/samples.ts, packages/gestures/src/recognizer/pressFacts.ts, packages/gestures/src/ui/inputEvent.ts
- size: design
- cause: synthetic double-click probes lack the recognizer's double-click classification
- confidence: sure

## Prediction chooses a carry action that cannot run at the current stage
- where: packages/routing/src/interactions/dispatcher/walk.ts:179 (walk)
- scenario: An immediate carry action and an ongoing carry action both match an enter, with the immediate binding ranked first. resolveOnly names the immediate action as the winner. Dispatch deterministically skips it on enter and can start the ongoing action. A winning ongoing binding has the inverse problem on drop.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: known carry-stage compatibility is checked only during invocation
- confidence: sure

## Prediction says an ongoing eager-press binding fires when dispatch stops as misbound
- where: packages/routing/src/interactions/dispatcher/walk.ts:179 (walk)
- scenario: Bind an ongoing action to pointerDown and explain an eager press that matches. The explanation reports would-fire, while dispatch logs a timing mismatch and returns unhandled. The dispatcher can determine this from the binding and invoker before calling any action.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: prediction bypasses static invoker compatibility checks
- confidence: sure

## A keyboard-disabled dispatcher can retain a scope's key lease
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:135 (useDispatcherIn)
- scenario: One canvas takes the keys, with a second canvas on its registry configured with keyboard false. Unmount the first canvas. The second still holds a lease, so the scope remains at the top of global key order even though its only remaining canvas has no keyboard listener. A previously used canvas on another scope cannot receive keys until reactivated. Turning keyboard off on the sole key-enabled canvas also leaves its lease intact.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lease tracks overall enablement instead of keyboard enablement
- confidence: sure

## Immediate drop actions lose the client coordinates carried by the event
- where: packages/routing/src/interactions/dispatcher/inputFacts.ts:174 (carried)
- scenario: A host sends a drop with both a world point and client coordinates. An immediate drop action that positions a fixed DOM popover can read world but gets undefined for clientX and clientY, even though those fields are available on the event and are populated for other positioned input. The browser's commit path also drops those coordinates while constructing the final event.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/ingest.ts
- size: function
- cause: drop and paste share a parameter branch that forwards no client position
- confidence: sure

## A keymap-only match can emit a dead-claim warning for an affordance that handles the press
- where: packages/routing/src/interactions/dispatcher/matcher.ts:237 (matchSortedWithBarred)
- scenario: With a keymap containing unrelated bindings open, drag an exclusive affordance with a valid ambient binding. The keymap-only pass emits a warning that the press was dropped before the ambient pass successfully starts the drag. That warning also consumes the once-per-owner diagnostic if the owner later loses its binding.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/walk.ts, packages/routing/src/interactions/dispatcher/dispatcher.ts
- size: function
- cause: claim diagnostics run against each routing pass independently
- confidence: sure

## Dead-claim diagnostics permanently retain dynamic affordance owner IDs
- where: packages/routing/src/interactions/dispatcher/matcher.ts:127 (reportDeadClaim)
- scenario: In development, mount and remove document contributions with instance-specific owner IDs. If each produces an exclusive claim with no matching binding, the module-global cache keeps every owner string after its contribution and dispatcher disappear. Repeating this keeps growing the cache.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded module-global warning deduplication
- confidence: sure

## Missing-action diagnostics permanently retain dynamic action IDs
- where: packages/routing/src/interactions/dispatcher/walk.ts:198 (reportUnregistered)
- scenario: A long-lived host creates and removes per-document actions with generated IDs. A stale binding reached after each action unregisters adds that ID to a module-global set, which grows across document and dispatcher lifetimes, including in production.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded module-global warning deduplication
- confidence: sure

## UI-driven handles ignore their action's active cursor
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:107 (begin)
- scenario: A slider starts an ongoing action whose descriptor supplies activeCursor but whose handle has no cursor callback. The dispatcher reports no active cursor for the UI handle, although the same descriptor started through a gesture supplies its active cursor. The UI path also loses the fallback Action.cursor and its binding params.
- evidence: read
- severity: low
- fix:
- size: line
- cause: UI registration drops the action's cursor metadata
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

<!-- done: 15 findings, files read: 16 -->
