## A removal-only preview is discarded as an empty handle
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:176 (isEmptyOngoingHandle)
- scenario: An ongoing preview action returns a handle exposing only the documented previewRemoves callback to hide scene nodes while a key is held. The dispatcher treats the handle as a pass, so the preview never reaches the canvas and a lower-ranked action can take the key.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing handle field in engagement check
- confidence: sure

## Canceling during drag-watch initialization still lets the canceled press start
- where: packages/routing/src/interactions/dispatcher/startGesture.ts:99 (startGesture)
- scenario: An action's watch publishes its first sample synchronously and a listener calls cancelAll, for example after changing tools. The dispatcher captures the cancellation counter only after the watch returns, so it still starts the outgoing drag and publishes its handle. A watch that synchronously opens a replacement drag in the same slot also allows the superseded start to run before the slot check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown guard starts after watch callbacks
- confidence: sure

## A keymap's declining held binding can swallow an otherwise usable chord
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:146 (routeThroughKeymap)
- scenario: Bind Tab as a held key inside a keymap and as a single key outside it. Let the held action's gate pass and its start return an empty handle, the documented runtime pass. The probe withholds the single-key Tab because it predicts the held action will fire. The actual held action declines and only the held event reaches the outside bindings, so the regular Tab action never receives its input. The same happens to Ctrl or Cmd chords meant to pass through when the keymap declines.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keystroke.ts
- size: design
- cause: held-key prediction irrevocably withholds the single-key dispatch
- confidence: sure

## UI begin returns a dead control when its start notification replaces the handle
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:141 (createUiOngoing.begin)
- scenario: A dispatcher subscriber sees a newly started scrub and synchronously begins the same action again. The second begin commits the first handle, but the first begin still returns its inactive control after notify. The documented return for a begin superseded while starting is null. The same gap exists when the notification synchronously cancels the handle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no ownership check after notifying subscribers
- confidence: sure

## A canvas that returns under the same host fails to reclaim its shortcuts
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:142 (useDispatcherIn)
- scenario: An enabled host with claimKeys renders a canvas, temporarily removes it, then renders one again using the same ref and registry. useKeyLease drops its registry from the key order on removal. The effect that activates claimKeys has no surface dependency, so the new canvas stays without keys until pressed or scrolled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: key claim effect tracks props but misses surface replacement
- confidence: sure

## A shadowed offhand binding is reported differently for an equivalent params thunk
- where: packages/routing/src/interactions/dispatcher/walk.ts:246 (walk)
- scenario: A mode-disallowed tool.offhand binding is below a winning binding for the same held key. With static capabilities params, resolveAll reports the offhand binding disabled by mode, while with a thunk returning the same params it reports shadowed. The default resolveAll contract leaves candidates below the winner shadowed without asking their gates.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/verdicts.ts
- size: function
- cause: variant mode gate runs past the winner only for static params
- confidence: sure

## Pointer cancellation drops a drag's last measured screen delta
- where: packages/routing/src/interactions/dispatcher/invocationCtx.ts:95 (cancelDrag)
- scenario: A pointer drag on a scaled surface receives moves with client coordinates, then loses pointer capture. Its onEnd sees the last world point and trail, but cannot read the last surface-space displacement even though feedMove recorded it and the context describes screenDelta as absent when client coordinates were missing. A viewport action that uses the final displacement during cancel cleanup would have to keep a separate copy.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cancel context copies world facts and omits the cached screen delta
- confidence: sure

## Switching tools misses a drag whose view has left the target list
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:136 (useDispatcherIn)
- scenario: Start an outgoing-tool drag in a secondary view, remove that view from targets, then switch tools before releasing the pointer. The listener set still tracks the old dispatcher for teardown, but the tool switch cancels only current targets. The outgoing action stays in flight and can survive until release or teardown after the incoming tool is already active.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/trackDispatchers.ts, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: tool switch enumerates current targets instead of dispatchers with live gestures
- confidence: sure

## Prediction reports a passing immediate action as the winner
- where: packages/routing/src/interactions/dispatcher/predict.ts:96 (resolveOnly)
- scenario: In the pen tool, start a new subpath immediately after closing one, then Mod-click with one anchor. pen.finishOpen's gate passes because the draft follows a close, but its immediate run returns pass because the draft cannot finish. Actual dispatch goes on to the plain pen click action, while resolveOnly and explain name pen.finishOpen. The API documents runtime fallthrough for ongoing starts and wheel handlers, and this immediate action uses the same kind of runtime decision.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatcherApi.ts, packages/path-tools/src/pen/penActions.ts
- size: design
- cause: prediction has no pure admission check for immediate runtime passes
- confidence: sure

## Page-action documentation overstates its priority over window dispatchers
- where: packages/routing/src/interactions/dispatcher/usePageActions.ts:15 (usePageActions)
- scenario: A page uses usePageActions alongside a dispatcher with keyboard: 'first' bound to the same shortcut. The window capture listener runs before the document bubble listener and can prevent the page action from running. The hook's documentation promises it runs ahead of every window dispatcher.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documented precedence omits the window capture phase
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
packages/routing/src/interactions/dispatcher/startGesture.ts
packages/routing/src/interactions/dispatcher/testing/dispatcherStubs.ts
packages/routing/src/interactions/dispatcher/trackDispatchers.ts
packages/routing/src/interactions/dispatcher/uiOngoing.ts
packages/routing/src/interactions/dispatcher/underPointer.ts
packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
packages/routing/src/interactions/dispatcher/useKeyLease.ts
packages/routing/src/interactions/dispatcher/usePageActions.ts
packages/routing/src/interactions/dispatcher/verdicts.ts
packages/routing/src/interactions/dispatcher/walk.ts

<!-- done: 10 findings, files read: 21 -->
