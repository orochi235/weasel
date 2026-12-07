## A gesture can claim another command's undo entry
- where: packages/routing/src/interactions/actions/lastOperation.ts:292 (LastOperationKeeper.ongoing)
- scenario: Hold a replayable drag, run an independent undoable keyboard command, then release the drag where it makes no edit. The watch sees exactly the command's push and installs the drag's panel. Adjusting the drag undoes the command. Only the drag's own entry should be replaced.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the gesture-wide watch identifies entries by time rather than action ownership
- confidence: sure

## A handle-reported nested param can erase sibling values used by the drag
- where: packages/routing/src/interactions/actions/lastOperation.ts:319 (LastOperationKeeper.ongoing)
- scenario: A binding supplies a nested options object, and the replayable handle reports one different leaf in the same group from the edited node through handle.params(). The whole group from the binding is lost, so the panel fills the other leaves from schema defaults. Adjusting one field can change another value that the gesture used.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shallow spread of nested params
- confidence: sure

## A role can be held at press on its old key but blocked on its replacement
- where: packages/routing/src/interactions/actions/modifierRoles.ts:73 (withRoleMods)
- scenario: A role declares Alt or Shift and a drag binding admits Alt alone. Tune the role to Ctrl. A Ctrl-drag is rejected even though an Alt-drag could reach the action with that role held before the rebind. The same failure occurs with a declared mod role and a binding admitting only Ctrl on Windows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: widening requires all declared keys to be admitted for an any-key role
- confidence: sure

## An empty nested yoke shadows a mounted canvas
- where: packages/routing/src/interactions/actions/scopeNode.ts:86 (ScopeNode.empty)
- scenario: Mount a canvas under the root, then mount a sibling yoke containing only another yoke. Root lookups follow the newer outer yoke and stop there, so the mounted canvas's actions and deps disappear from root chrome. A yoke with no canvas anywhere beneath it should be skipped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: emptiness checks direct child count alone
- confidence: sure

## An adjustment to a no-op leaves the superseded operation available to Redo
- where: packages/routing/src/interactions/actions/lastOperation.ts:230 (LastOperationKeeper.adjust)
- scenario: Widen a shape by 3, then adjust it to 0 in an action that skips zero edits. The panel correctly stays editable, but pressing Redo restores the width change of 3 that the user just replaced. A successful zero adjustment should remove the superseded entry from normal redo.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts, packages/history/src/journal.ts, packages/history/src/historyTypes.ts
- size: design
- cause: the successful replacement creates no entry to displace the undone original
- confidence: sure

## A UI edit's old starting params can override the values used for its final update
- where: packages/routing/src/interactions/actions/lastOperation.ts:319 (LastOperationKeeper.ongoing)
- scenario: Begin a UI edit with opacity 0.8 and width 2, then update with just width 3. The dispatcher hands the update as replacement ctx.params and a tuning can fill opacity with 0.5 for that update. The panel still records 0.8 because opts.params carries the original begin params, so replaying a width change also changes opacity.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: UI start binding params are merged back into replacement updates
- confidence: sure

## A location-gated gesture can commit but cannot be adjusted
- where: packages/routing/src/interactions/actions/lastOperation.ts:327 (LastOperationKeeper.ongoing)
- scenario: An enabled predicate allows a replayable drag on a particular view or over a node at the press point. The dispatcher runs it there. The panel undoes it and calls host.admits without the original point or view, so the predicate refuses and the panel restores the old entry and dismisses. The adjustment should test eligibility using the context in which the gesture was offered.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: the replay gate uses the imperative trigger's location context
- confidence: sure

## A nested form group loses fields added by a tuning
- where: packages/routing/src/interactions/actions/tunedForm.ts:30 (formWith)
- scenario: An action's brush group declares width and a tuning's brush group declares hardness. Both forms answer, but the panel shows width alone. A same-path leaf collision should favor the action while hardness remains available to adjust.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: form children are merged only at the top level
- confidence: sure

## Reusing a defaults object in a later scope silently drops that scope's override
- where: packages/routing/src/interactions/actions/tuning.ts:72 (wrapInvoker)
- scenario: A root tuning supplies a shared object with axis x, a middle scope tunes axis y, and an inner scope reuses the root defaults object to restore x. Registry paramsOf reports x. The invoker and the tuned predicates see y because the inner wrapper is skipped on finding the same object under the middle wrapper.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: wrapper deduplication conflates params identity with tuning position
- confidence: sure

## Invoker tuning can revive nested defaults that paramsOf replaced
- where: packages/routing/src/interactions/actions/tuning.ts:76 (wrapInvoker)
- scenario: A root tune supplies options with color red, a child replaces options with null, and a call supplies options with width 3. paramsOf resolves options to width alone, but the action receives color red too. The child null is combined with the caller's object before the root wrapper sees either, so the action sees a different answer than the preview of its resolved values.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: wrapper layering groups deep merges in reverse of the public resolver
- confidence: sure

## A control can keep editing the old registry after its provider changes
- where: packages/routing/src/interactions/actions/useOngoingAction.ts:61 (useOngoingAction)
- scenario: A mounted control opens a slider edit, then its context supplies a different registry with the same action id while the first canvas remains mounted. The next input updates and commits the first canvas's handle instead of opening the action in the new registry, because the recorded owner is checked only by id.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the retained handle has no registry identity
- confidence: sure

## Adjusting an operation after a document switch can edit both documents
- where: packages/routing/src/interactions/actions/lastOperation.ts:199 (LastOperationKeeper.adjust)
- scenario: Keep a canvas scope mounted while replacing its scene and history. Its last operation is still held from the old scene. Adjusting an immediate action undoes the old scene's entry, then reruns with the same scope's live deps against the new scene. The adjustment should expire when the scope's history changes.
- evidence: read
- severity: high
- fix:
- size: function
- cause: the guard checks the edit stack of the captured history without checking the host's current history
- confidence: sure

## Rebinding to mod can override an explicitly forbidden platform modifier
- where: packages/routing/src/interactions/actions/modifierRoles.ts:75 (withRoleMods)
- scenario: Bind a drag with Shift optional and mod explicitly false. Rebind its Shift role to mod. The generated optional Ctrl and Meta flags are folded with mod false by matchModifiers, so the platform modifier is now allowed despite the binding explicitly forbidding it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: widening physical modifier fields ignores the explicit mod requirement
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

<!-- done: 13 findings, files read: 15 -->
