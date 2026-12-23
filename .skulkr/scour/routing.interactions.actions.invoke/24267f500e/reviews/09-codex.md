## An edit evicted immediately still opens the last-operation panel
- where: packages/routing/src/interactions/actions/lastOperationStack.ts:28 (watchEntry)
- scenario: Set the history limit to zero and run an action with a params form that edits the scene. The history emits a push for the edit after evicting its entry. The keeper publishes that entry as adjustable, then dismisses the panel on the first adjustment because there is nothing to undo. A push with no surviving entry should never open the panel.
- evidence: read
- severity: low
- size: line
- cause: push notification used as proof of retention
- confidence: sure

## Registry gates use an untuned location while the action receives a tuned location
- where: packages/routing/src/interactions/actions/scopeOperationHost.ts:31 (enabledFor)
- scenario: Tune a location-sensitive command with a default world point or view id and call trigger without explicit params. The wrapped predicate receives the defaults in its params argument, but its at and viewId arguments are taken from the raw call. An enabled predicate that uses those arguments can refuse an edit at a valid tuned location, or approve a location different from the one it will edit. The same mismatch affects begin and preview.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: gate coordinates extracted before tuning
- confidence: sure

## A keyboard gesture is rechecked at the scene origin during adjustment
- where: packages/routing/src/interactions/actions/lastOperation.ts:287 (LastOperationKeeper.ongoing)
- scenario: Bind a replayable action to keyHeld and use an enabled predicate that admits absent points for keyboard invocation but requires a hit when a point is present. The key commits on a selection away from the origin. Adjusting the result passes the context's synthetic {x: 0, y: 0} to the predicate, so it refuses and the panel closes. The adjustment should use the original gate's absent point.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: reconstructed gate point from invocation fallback
- confidence: sure

## Adjusting a retained gesture can replay the old handler after an immediate replacement
- where: packages/routing/src/interactions/actions/scopeOperationHost.ts:48 (createScopeOperationHost)
- scenario: Commit a replayable gesture, then register an immediate action over the same id while leaving history unchanged. If the replacement admits the panel params, adjusting runs the old gesture's replay after undoing its entry. The immediate replacement cannot admit an ongoing gesture, so the adjustment should leave the original edit in place.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts
- size: function
- cause: admission checks existence without invoker timing
- confidence: sure

## The last-operation panel can capture the next gesture's options
- where: packages/routing/src/interactions/actions/lastOperation.ts:302 (LastOperationKeeper.ongoing)
- scenario: A polygon insert binding computes its side count from the current scene, for example alternating between five and six sides based on the number of polygons already inserted. The commit reads the thunk and inserts five sides. The keeper reads the same thunk after insertion, shows six sides, and uses six when the user adjusts a separate field. The panel and replay should start from the params the commit consumed.
- evidence: read
- severity: medium
- size: design
- cause: params re-resolved after committing
- confidence: sure

## A gesture's wheel edit can prevent its own last operation from being kept
- where: packages/routing/src/interactions/actions/lastOperation.ts:317 (LastOperationKeeper.ongoing)
- scenario: A replayable held gesture uses the documented onWheel hook to scrub a value, writing its first history entry on the first wheel event. On release it finishes that same edit. The watcher treats the wheel callback's push as someone else's edit because only start, onMove and onEnd are marked as the gesture's own callbacks. The single edit should still be eligible for adjustment.
- evidence: read
- severity: low
- size: function
- cause: wheel callback omitted from ownership tracking
- confidence: sure

## Sharing a key spec can make a command call the wrong target predicate
- where: packages/routing/src/interactions/actions/useCommand.ts:146 (live)
- scenario: A command initially uses the same drag spec object for two bindings with different params. On rerender it gives the second binding a structurally equivalent spec with a new target predicate. The stable comparison allows that callback change, but both wrapped specs were copied through the first binding's path. The second binding continues consulting the first predicate instead of its new one.
- evidence: read
- severity: low
- size: function
- cause: path-sensitive wrappers cached by source identity
- confidence: sure

## A platform alias can block a modifier role from moving to the opposite key
- where: packages/routing/src/interactions/actions/modifierRoles.ts:68 (withRoleMods)
- scenario: On macOS a binding allows {mod: 'optional'} for a role declared on mod. Move the role to Ctrl and press Ctrl before starting the drag. The widener treats the named mod as explicitly covering both Ctrl and Meta, while the matcher only applies it to Meta on macOS. Ctrl is still forbidden at the press, although pressing it after the gesture starts activates the role.
- evidence: read
- severity: medium
- size: function
- cause: widening and matching resolve platform aliases differently
- confidence: sure

## Files read
packages/routing/src/interactions/actions/invoker.ts
packages/routing/src/interactions/actions/keyOrder.ts
packages/routing/src/interactions/actions/lastOperation.ts
packages/routing/src/interactions/actions/lastOperationStack.ts
packages/routing/src/interactions/actions/lastOperationValues.ts
packages/routing/src/interactions/actions/modifierRoles.ts
packages/routing/src/interactions/actions/overlay.ts
packages/routing/src/interactions/actions/proposedNode.ts
packages/routing/src/interactions/actions/refusal.ts
packages/routing/src/interactions/actions/registry.ts
packages/routing/src/interactions/actions/scopeNode.ts
packages/routing/src/interactions/actions/scopeOperationHost.ts
packages/routing/src/interactions/actions/showPreview.ts
packages/routing/src/interactions/actions/toolOffhand.ts
packages/routing/src/interactions/actions/tunedForm.ts
packages/routing/src/interactions/actions/tuning.ts
packages/routing/src/interactions/actions/useCommand.ts
packages/routing/src/interactions/actions/useLastOperation.ts
packages/routing/src/interactions/actions/useOngoingAction.ts
<!-- done: 8 findings, files read: 19 -->
