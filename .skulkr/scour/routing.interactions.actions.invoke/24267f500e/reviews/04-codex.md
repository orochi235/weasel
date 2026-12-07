## A UI replay restores fields that the last update dropped
- where: packages/routing/src/interactions/actions/lastOperation.ts:319 (LastOperationKeeper.ongoing)
- scenario: Begin a replayable slider edit with `{ amount: 1, mode: 'special' }`, then update it with `{ amount: 2 }` so the action uses its usual mode. The dispatcher preserves the initial payload in `opts.params`, while the update replaces `ctx.params`. The keeper spreads both together and records `mode: 'special'`, so adjusting the amount replays in the wrong mode.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: merging the initial UI payload with its replacement
- confidence: sure

## Changing the action registry leaves a control editing its old canvas
- where: packages/routing/src/interactions/actions/useOngoingAction.ts:61 (useOngoingAction)
- scenario: A control begins an edit in one registry, then its context changes to a different registry with the same action id while the original dispatcher remains mounted. Its next input updates the original handle, and committing edits the old canvas. The open handle should be retired when the registry changes and new input should resolve in the current registry.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: open control identity omits its registry
- confidence: sure

## A tuned form can lose fields when it shares a group with the action
- where: packages/routing/src/interactions/actions/tunedForm.ts:30 (formWith)
- scenario: An action declares `brush.size` and its tuning supplies `brush.opacity`. The shallow children merge replaces the tuning's entire `brush` group, so the panel omits opacity even though the two leaf paths differ.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: shallow schema merge
- confidence: sure

## An empty nested yoke can intercept root action lookup
- where: packages/routing/src/interactions/actions/scopeNode.ts:86 (ScopeNode.empty)
- scenario: Mount a canvas as one root child, then mount an outer yoke as the newest root child with an inner yoke beneath it. With no canvas in either yoke, the root still descends into the outer one because it has a child. Root toolbar commands then miss the mounted canvas even though the yoke branch has no canvas to answer.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: testing immediate child count instead of descendant membership
- confidence: sure

## Reusing a params object in a later tuning silently drops its precedence
- where: packages/routing/src/interactions/actions/tuning.ts:72 (wrapInvoker)
- scenario: Register three tunings in order with params object A setting `axis: 'x'`, object B setting `axis: 'y'`, then the same A object again. Registry `paramsOf` reports x, but the action runs with y because the later A wrapper is skipped. The matching predicate wrappers also skip that layer.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: deduplication by params identity across distinct tuning layers
- confidence: sure

## Rebinding a partly admitted role leaves the new key unable to start the gesture
- where: packages/routing/src/interactions/actions/modifierRoles.ts:73 (withRoleMods)
- scenario: A role accepts either Alt or Shift by default, and a binding admits Shift but omits Alt. Rebind the role to Ctrl. A press with Ctrl now fails to reach the action, even though the binding allowed the role to be active at press via Shift. Pressing Ctrl after the drag starts still activates the role.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: checking that all prior role keys were admitted despite any key holding the role
- confidence: likely

## Adjusting a drag loses the point and view used to admit it
- where: packages/routing/src/interactions/actions/lastOperation.ts:327 (LastOperationKeeper.ongoing)
- scenario: A replayable drag's enabled predicate permits edits in a particular view or inside a world-space region. The dispatcher supplies the view and point and the drag commits successfully. Adjusting its panel value then undoes it, checks permission with no view and no point unless the caller happened to include `world` in the params, and rejects and rolls back an adjustment that should have succeeded.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: replay admission drops original invocation context
- confidence: sure

## Adjusting an operation after a history swap can edit two documents
- where: packages/routing/src/interactions/actions/lastOperation.ts:199 (LastOperationKeeper.adjust)
- scenario: A host switches its history dep and registered edit callback to document B in the same mounted input scope after an operation on document A. The old stack still has the recorded entry on top, so adjustment undoes A and reruns the live command against B. The watcher sees no commit on A and the panel reports success. An operation whose host history changed should expire before touching either document.
- evidence: read
- severity: high
- fix: 
- size: line
- cause: stack validation never compares the host's current history
- confidence: sure

## A zero-effect adjustment leaves the superseded edit available on Redo
- where: packages/routing/src/interactions/actions/lastOperation.ts:230 (LastOperationKeeper.adjust)
- scenario: Widen an object by three units, then adjust the amount to zero. The action correctly creates no new undo entry. The adjustment leaves the widening entry on the redo stack, so after dismissing the panel a normal Redo widens the object by three, even though the panel had replaced that operation with a zero-effect one.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts, packages/history/src/journal.ts
- size: design
- cause: using ordinary undo to replace an operation without retiring its redo entry
- confidence: sure

## Last-operation adjustments create spurious branches in branching history
- where: packages/routing/src/interactions/actions/lastOperation.ts:212 (LastOperationKeeper.adjust)
- scenario: Enable branching history, run a command, and scrub three successive values in its last-operation panel. Each undo followed by a new push retires the previous value as a branch, exposing superseded versions as alternate futures and consuming any configured branch retention budget. Replacing an entry in place should preserve the existing branch structure.
- evidence: read
- severity: low
- fix: packages/history/src/history.ts, packages/history/src/forks.ts
- size: design
- cause: ordinary undo and push used as a history replacement
- confidence: sure

## Changing tools dismisses the last operation of a UI-driven edit
- where: packages/routing/src/interactions/actions/lastOperation.ts:331 (LastOperationKeeper.ongoing)
- scenario: A sidebar slider starts a replayable action with `begin` and commits it to history. Choose a different drawing tool. The keeper drops the slider's panel as if the outgoing tool supplied its binding, even though the invocation came from toolbar or inspector chrome and belongs to no tool gesture.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: all ongoing invocations marked as tool gestures
- confidence: sure

## Files read

packages/routing/src/interactions/actions/invoker.ts
packages/routing/src/interactions/actions/keyOrder.ts
packages/routing/src/interactions/actions/lastOperation.ts
packages/routing/src/interactions/actions/modifierRoles.ts
packages/routing/src/interactions/actions/overlay.ts
packages/routing/src/interactions/actions/refusal.ts
packages/routing/src/interactions/actions/registry.ts
packages/routing/src/interactions/actions/scopeNode.ts
packages/routing/src/interactions/actions/showPreview.ts
packages/routing/src/interactions/actions/toolOffhand.ts
packages/routing/src/interactions/actions/tunedForm.ts
packages/routing/src/interactions/actions/tuning.ts
packages/routing/src/interactions/actions/useCommand.ts
packages/routing/src/interactions/actions/useLastOperation.ts
packages/routing/src/interactions/actions/useOngoingAction.ts

<!-- done: 11 findings, files read: 15 -->
