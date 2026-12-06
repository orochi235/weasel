## Auto-commit ends the old UI handle with the new handle's dependencies
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:39 (commitPrior)
- scenario: Begin a scrub with deps for document A, then begin the same action with deps for document B. The first scrub's commit receives B's deps, although ending it through its own control supplies A's deps. An onEnd that looks up the edited document through ctx.deps commits to the wrong document.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts
- size: function
- cause: prior handle's dependency context discarded
- confidence: sure

## A reentrant UI begin leaves two scrubs of the same action active
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:85 (begin)
- scenario: Begin A, then begin A again while the first scrub's auto-commit callback synchronously begins A. The callback starts a scrub and records it in byAction. The outer begin then opens another scrub and overwrites that index. Both handles stay in flight and subsequent begins only commit the indexed one.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts
- size: design
- cause: same-action replacement is unguarded across callbacks
- confidence: sure

## Synchronous cancellation during subscription leaves a stale live subscription
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:73 (open)
- scenario: A handle's subscribe reports the initial state synchronously and a dispatcher subscriber responds by canceling all gestures. The handle is already visible to cancelAll, but its unsubscribe and owner metadata have yet to be installed. Open resumes and installs them for the removed handle, leaking the subscription and leaving the owner engaged.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/inFlightGestures.ts
- size: function
- cause: reentrant notification before registration completes
- confidence: sure

## An ineligible keymap binding can block the ambient gesture it cannot handle
- where: packages/routing/src/interactions/dispatcher/predict.ts:18 (bindsInKeymap)
- scenario: With a keymap open, press on a surface where its click binding's action has an eligible rule that is false. The pointerdown lookahead sees the click in rank().ordered and suppresses the ambient drag. Had the click been dispatched, the same ranking would reject it as ineligible. The same false positive affects the held-key twin and double-click lookaheads.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/predict.ts
- size: line
- cause: lookahead treats pre-eligibility matches as reachable
- confidence: sure

## An open keymap with a click binding disables middle-button panning
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:115 (routeThroughKeymap)
- scenario: Open a keymap with a plain click binding and middle-drag to pan. The buffered middle press is relabeled as a hypothetical click, matches the keymap, and is withheld from the pan. The recognizer never synthesizes a click from a middle press. The same lookahead can block mouse drags for a touch/pen-only long-press.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/keymapRoute.ts
- size: function
- cause: speculative stroke conversion ignores the recognizer's button and pointer-type rules
- confidence: sure

## A group-target double-click binding can lose its keymap on the first click
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:122 (routeThroughKeymap)
- scenario: Open a one-shot keymap that binds a double-click on a group, then double-click a child whose normal hit is a shape and whose double-click hit is its group. The first click lacks the separate double-click classification, so relabeling it as doubleclick fails the group target and closes the keymap. The real doubleclick carries the group classification but arrives after the keymap closed.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/keymapRoute.ts, packages/gestures/src/recognizer/pressFacts.ts, packages/gestures/src/ui/inputEvent.ts
- size: design
- cause: synthesized lookahead loses the alternate double-click target
- confidence: sure

## Prediction picks carry actions that cannot run at the current stage
- where: packages/routing/src/interactions/dispatcher/predict.ts:47 (routed)
- scenario: Register an immediate action and an ongoing action for the same carry type, with the immediate one ranked first. Resolving the carry's enter reports the immediate action as the winner. Real dispatch skips it at enter and starts the ongoing action. On drop, the inverse mismatch is possible when an ongoing candidate ranks first and no handle is in flight.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/predict.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: design
- cause: invocation-stage validation is bypassed by the predicting walk
- confidence: sure

## Prediction stops at an invalid hover binding that live dispatch skips
- where: packages/routing/src/interactions/dispatcher/predict.ts:47 (routed)
- scenario: An ongoing action is accidentally assigned a hover binding ahead of a valid immediate hover action. ResolveOnly reports the ongoing action as the winner. Live hover cannot open an ongoing handle, logs the misbinding, and invokes the immediate action instead.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/predict.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: design
- cause: the predicting walk omits static invoker compatibility
- confidence: sure

## Canceling an in-flight drag by hand-off publishes a live trail at onEnd
- where: packages/routing/src/interactions/dispatcher/invocationCtx.ts:73 (pumpDrag)
- scenario: A drag returns pass from onMove and retains its canceled trail from onEnd. The end receives the same pointermove event and array the previous onMove received, although the invocation contract promises an onEnd snapshot. Any consumer holding and mutating the DragSample array from the move can change the saved end trail as well.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/invocationCtx.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: snapshot selection is based on event kind rather than callback phase
- confidence: sure

## Replacing the view source leaves redraw subscribed to the old dispatchers
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:205 (useDispatchersChanged)
- scenario: Keep the root dispatcher and canvas mounted while replacing views with a new resolver, target list, and subscribe callback. The effect subscribes to the new source but emits no initial change. An action that starts a UI-driven preview on a new view before any DOM event receives no redraw, while the old view's dispatcher remains watched until a later notification, input, or teardown.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: function
- cause: swapping the view subscription does not resync the watched dispatcher list
- confidence: sure

## Diagnostic deduplication retains every distinct missing action ID for the module's lifetime
- where: packages/routing/src/interactions/dispatcher/walk.ts:194 (reportUnregistered)
- scenario: An editor repeatedly loads and unloads contributed bindings with generated action IDs whose actions have gone away when input arrives. Each missing ID enters a module-wide set that survives the surface and has no size limit. Exclusive claims with generated owners have the same problem in development.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/walk.ts, packages/routing/src/interactions/dispatcher/matcher.ts
- size: function
- cause: unbounded module-level warning caches
- confidence: sure

## An unbound long-press closes a keymap before its bound context-menu fallback
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:123 (routeThroughKeymap)
- scenario: Open a one-shot keymap with a contextMenu binding but no longPress binding and hold a finger on its target. The recognizer dispatches longpress first. The router counts this unhandled event as a stroke and closes the keymap when that dispatch's batch returns. The recognizer then dispatches the contextmenu fallback, which no longer reaches the binding.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/keymapRoute.ts, packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: design
- cause: the two stages of a hold settle the keymap independently
- confidence: sure

## UI-driven handles ignore their action's active cursor
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:107 (begin)
- scenario: Open a UI-driven scrub on an action declaring activeCursor and returning a handle with onMove and onEnd. The handle appears in flight, but the cursor lookup has no action metadata and cannot use activeCursor or fall back to Action.cursor. The same action supplies cursor metadata when opened by a gesture.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts
- size: line
- cause: UI registration omits the action descriptor and params
- confidence: sure

## Keymap Escape can consume the key without doing either Escape operation
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:83 (routeThroughKeymap)
- scenario: Open a held keymap while a UI scrub or drag is active, then press Escape where the outside Escape binding runs an immediate action that handles the key without canceling the gesture. The router treats handled as proof that the active gesture was canceled and skips closeInnermost. The held keymap is only marked used and both it and the gesture remain active.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/keymapRoute.ts, packages/routing/src/interactions/dispatcher/dispatcher.ts
- size: design
- cause: generic routing outcome is used as the cancellation result
- confidence: sure

## Replacing the canvas element leaves input attached to the detached element
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:142 (useDispatcherIn)
- scenario: Keep the hook owner and its ref mounted while changing the key of its canvas element. React updates canvasRef.current to the new element, but unchanged effect dependencies retain the old listener set. The new element receives no dispatcher pointer input, and the detached element remains held by the listener closures until another dependency changes or the hook unmounts.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: the effect tracks ref identity instead of the attached element
- confidence: sure

## A throwing handle subscription leaves an ongoing action half registered
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:73 (open)
- scenario: An ongoing action starts successfully but its optional subscribe callback throws while setting up a preview source. The exception escapes input dispatch or UI begin after the handle was inserted and before its owner and cursor metadata were installed. A UI caller gets no control and the handle remains in flight until a dispatcher-wide cancellation.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/inFlightGestures.ts, packages/routing/src/interactions/dispatcher/uiOngoing.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: design
- cause: a fallible subscription executes inside a partial registration
- confidence: sure

## A gesture-only cancel during UI start incorrectly cancels the new UI scrub
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:100 (begin)
- scenario: Start a UI scrub whose start cancels competing pointer gestures with cancelAll('cancel', { keepUi: true }). That call preserves every already-open UI handle but advances the shared ending counter anyway. The UI start sees the counter change, cancels its own handle, and returns null even though the requested cancellation expressly preserves UI handles.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts, packages/routing/src/interactions/dispatcher/dispatcher.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: design
- cause: shared cancellation counter ignores which handles the cancellation covers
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

<!-- done: 17 findings, files read: 16 -->
