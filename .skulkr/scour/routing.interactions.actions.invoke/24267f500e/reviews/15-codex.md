## A replacement enabled callback loses earlier tuning defaults
- where: packages/routing/src/interactions/actions/tuning.ts:165 (tuneOnce)
- scenario: An outer scope tunes a command with a default mode and an inner scope overrides only enabled with a predicate for that mode. Trigger without explicit params and the predicate sees no mode, although run would receive the outer default.
- evidence: read
- severity: medium
- size: function
- cause: replacing the callback discards its parameter layers
- confidence: sure

## Preview-only actions gate against an untuned location
- where: packages/routing/src/interactions/actions/tuning.ts:128 (invokedParams)
- scenario: Register an action with preview and a view-dependent eligible rule, then tune its default viewId. With neither invoker nor enabled, preview eligibility is checked without the tuned view even though the preview itself would receive it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/runGates.ts
- size: function
- cause: parameter lookup ignores the preview wrapper
- confidence: sure

## Gesture adjustment checks the canvas deps instead of the originating view's deps
- where: packages/routing/src/interactions/actions/scopeOperationHost.ts:35 (createScopeOperationHost)
- scenario: Start a replayable action in a CanvasView that overrides a required dep used by enabled. If the view permits the edit and the canvas-level dep refuses it, the panel undoes the edit, refuses its replay, restores the original and dismisses. If the answers are reversed after the edit, the panel can replay an edit the view would now refuse. The dispatcher exposes the view's live deps and rule context through the press scope, but the keeper saves only the view ID.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts
- size: function
- cause: replay gate discards the routed press scope
- confidence: sure

## A replayable drop or paste loses its carried items at adjustment
- where: packages/routing/src/interactions/actions/lastOperation.ts:301 (LastOperationKeeper.ongoing)
- scenario: Bind an ongoing importer with a params form and replay callback to paste, and gate it on a supported carried item. Pasting commits the import and opens its panel. Adjusting an import setting dismisses the panel because the gate receives no carried items, although the original paste supplied them and the handle can replay them.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/invocationCtx.ts
- size: function
- cause: saved gesture facts represent carry but omit drop and paste
- confidence: sure

## Adjusting an immediate operation can lose the original gesture's admission facts
- where: packages/routing/src/interactions/actions/lastOperation.ts:245 (LastOperationKeeper.wrap)
- scenario: A double-click starts on an eligible object and releases just outside it while still within gesture slop. The dispatcher gates at the press and the immediate action commits. The adjustment gates at params.world, the release, so the action refuses and the panel dismisses. An immediate drop gated on carried items has the same failure because the rerun goes through the programmatic trigger gate with no carried argument.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeOperationHost.ts, packages/routing/src/interactions/dispatcher
- size: design
- cause: a bound action is replayed with programmatic gate semantics
- confidence: sure

## Replacing a tuning during a drag can make the panel show values the drag never used
- where: packages/routing/src/interactions/actions/lastOperation.ts:310 (LastOperationKeeper.ongoing)
- scenario: Start a plain Insert drag with a size or style tuning, then replace the tuning registration before release while the tool remains active. Insert commits through the tuning wrapper captured at start. The panel resolves defaults again from current registrations and can show the new value and use it on the first adjustment of an unrelated field.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/tuning.ts
- size: design
- cause: held values are read from live registrations instead of the invoker that committed
- confidence: sure

## Rerunning an immediate command can introduce defaults added after the original run
- where: packages/routing/src/interactions/actions/scopeOperationHost.ts:48 (createScopeOperationHost)
- scenario: Run a command with a numeric panel field and no optional mode, so it uses its built-in mode. Register a tuning that sets mode, then adjust only the numeric field. The saved params omit mode, so the live invoker supplies the newly registered default and the replacement changes both the number and the mode.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/actions/tuning.ts
- size: design
- cause: already-resolved replay params are layered over current defaults
- confidence: sure

## A UI edit's panel can show a tuning value that changed after its final update
- where: packages/routing/src/interactions/actions/lastOperation.ts:304 (LastOperationKeeper.ongoing)
- scenario: A replayable slider action caches the tuned values it receives on each update and commits that cached preview. A tuning thunk returns a different value after the final update and before commit. The panel resolves the thunk at commit against the last raw update and shows the newer value, then feeds it to replay when the user edits another field.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/tuning.ts
- size: function
- cause: the keeper saves raw UI updates and re-resolves them after they ran
- confidence: sure

## An edit in a view with its own history never opens the last-operation panel
- where: packages/routing/src/interactions/actions/lastOperation.ts:268 (LastOperationKeeper.ongoing)
- scenario: A routed CanvasView supplies its own history dep and a replayable action declares and uses it on commit. The view's history receives the entry, while the keeper watches the canvas history from the registry scope, so no operation is held for adjustment.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeOperationHost.ts, packages/routing/src/interactions/actions/pressScope.ts
- size: design
- cause: history tracking ignores the originating view
- confidence: sure

## Files read

packages/routing/src/interactions/actions/invoker.ts
packages/routing/src/interactions/actions/keyOrder.ts
packages/routing/src/interactions/actions/lastOperation.ts
packages/routing/src/interactions/actions/lastOperationStack.ts
packages/routing/src/interactions/actions/lastOperationValues.ts
packages/routing/src/interactions/actions/modifierRoles.ts
packages/routing/src/interactions/actions/overlay.ts
packages/routing/src/interactions/actions/pressScope.ts
packages/routing/src/interactions/actions/previewItems.typetest.ts
packages/routing/src/interactions/actions/proposedNode.ts
packages/routing/src/interactions/actions/refusal.ts
packages/routing/src/interactions/actions/registry.ts
packages/routing/src/interactions/actions/runGates.ts
packages/routing/src/interactions/actions/runParams.ts
packages/routing/src/interactions/actions/scopeNode.ts
packages/routing/src/interactions/actions/scopeOperationHost.ts
packages/routing/src/interactions/actions/showPreview.ts
packages/routing/src/interactions/actions/toolOffhand.ts
packages/routing/src/interactions/actions/tunedForm.ts
packages/routing/src/interactions/actions/tuning.ts
packages/routing/src/interactions/actions/useCommand.ts
packages/routing/src/interactions/actions/useLastOperation.ts
packages/routing/src/interactions/actions/useOngoingAction.ts

<!-- done: 9 findings, files read: 23 -->
