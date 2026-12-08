## Bulk cancellation can end a subscribed gesture twice
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:108 (takeAll)
- scenario: Two ongoing actions are in flight. During cancel-all, the first handle's unsubscribe synchronously calls cancel-all again. The nested call takes and ends the second handle, then the outer call returns its original snapshot and ends that same handle again. Each handle should end once.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bulk removal calls user cleanup before detaching the whole batch
- confidence: sure

## Equivalent params suppress a fallback with different gesture options
- where: packages/routing/src/interactions/dispatcher/walk.ts:185 (walk)
- scenario: Two matching drag bindings call the same action with the same params but different role overrides. Its start declines with an empty handle when the first binding's role is inactive. The next binding would activate the role and start, but the walk skips it as a duplicate. Distinct invocation options should remain eligible for fallback.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: gate deduplication also suppresses invocation attempts
- confidence: sure

## A reentrant UI begin during subscription orphans the inner handle
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:129 (createUiOngoing)
- scenario: A UI handle synchronously publishes its initial state from subscribe. A dispatcher listener starts the same action in response. The inner begin registers its handle while the outer begin has yet to update byAction. The outer begin then overwrites that index, leaving both handles in flight. Ending or replacing the indexed handle leaves the other active instead of preserving the one-handle-per-action contract.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: UI action ownership is registered after user subscription code
- confidence: sure

## A subscription that cancels its gesture and then throws ends it twice
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:90 (open)
- scenario: A handle's subscribe calls its listener immediately. A dispatcher subscriber cancels the gesture, which runs onEnd. Subscribe then throws while setting up its own listener. Open rethrows even though the handle is already gone, so the UI and input callers run their failed-open cancellation and call onEnd again. The subscription error should be reported with a single onEnd call.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/uiOngoing.ts
- size: function
- cause: throwing subscription path loses the already-ended result
- confidence: sure

## Escape dismisses a tapped keymap when it cancels a gesture
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:123 (routeThroughKeymap)
- scenario: Open a tapped keymap while a UI scrub is in flight and press Escape with an outside Escape binding that calls cancelAll. The router sees the scrub disappear, but inputSeen also settles and closes the tapped keymap. The documented Escape precedence leaves the keymap open when the gesture took Escape to cancel.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/keymapStack.ts
- size: function
- cause: marking the keystroke taken also settles the keymap
- confidence: sure

## A disabled held binding can intercept an otherwise cascading key
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:138 (routeThroughKeymap)
- scenario: A cascade keymap has a held H action whose enabled gate declines, and the ordinary scope binds immediate H. The key half is withheld by the held-binding probe, then the held half declines and cascades only the held event. The ordinary H action never sees its event, even though the keymap took neither form.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/predict.ts, packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: design
- cause: reservation of the first key half has no fallback when the second declines
- confidence: sure

## Distinct collection-valued binding params are treated as duplicates
- where: packages/routing/src/interactions/dispatcher/walk.ts:152 (variantsJudged)
- scenario: Two bindings for one action carry params containing different Sets, for example an empty target set followed by a set with a selected target. The gate declines the first set. sameParams compares enumerable keys, so both sets look empty and the second binding never gets its gate checked. The same comparison recurses without a bound on independently created cyclic param graphs.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/bindingOpts.ts
- size: function
- cause: recursive enumerable-key equality assumes acyclic record-shaped values
- confidence: sure

## A shadowed params thunk can throw after the winner has run
- where: packages/routing/src/interactions/dispatcher/walk.ts:184 (walk)
- scenario: The first binding's immediate action changes the selection or switches the tool. A lower-ranked match has a params thunk reading the selected object or tool state that just disappeared. The walk evaluates that thunk before its not-asked check and can throw out of handleInput after the winner has already made its changes. Ordinary dispatch should leave the lower binding's thunk untouched once the winner has fired.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: params resolution precedes the shadowed-candidate check
- confidence: sure

## Predicting an already-held key can name an action that does not run
- where: packages/routing/src/interactions/dispatcher/predict.ts:48 (routed)
- scenario: Hold Space to start an ongoing pan and query resolveOnly or explain for its next keyHeld down. Prediction walks the bindings and names a winner. Real dispatch handles the repeat in pumpGesture without walking or invoking any binding. The prediction should reflect that the held key is already accounted for.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatcher.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: prediction receives aggregate engagement without the held gesture id
- confidence: sure

## A canvas-less keyboard dispatcher keeps a removed canvas's key lease alive
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:131 (useDispatcherIn)
- scenario: Mount a canvas plus a canvas-less app-wide dispatcher with yieldKeys on the same registry. Press the canvas, then unmount it while another scope remains mounted. The canvas-less dispatcher still counts toward the registry lease, so the removed canvas's registry stays at the head of key order and the app-wide dispatcher continues to yield to it. Removing the last canvas should release the canvas lease and allow keyboard routing to recover.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useKeyLease.ts
- size: function
- cause: lease counts keyboard listeners without checking which have a surface
- confidence: sure

## A keymap stays open when its entry becomes an ordinary contribution
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:65 (stillLive)
- scenario: Open a modal keymap, then replace entriesById with a contribution under the same id that declares always eligibility and no keymap. liveScope returns ambient, so the stale keymap remains open and can keep swallowing ordinary keys or run the replacement's bindings in the keymap-only pass. Removing keymap eligibility should stop the old modal routing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: liveness accepts an entry without keymap eligibility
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

<!-- done: 11 findings, files read: 16 -->
