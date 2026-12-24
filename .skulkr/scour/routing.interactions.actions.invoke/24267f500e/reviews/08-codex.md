## Replay gives point-free gestures an artificial point
- where: packages/routing/src/interactions/actions/lastOperation.ts:286 (LastOperationKeeper.ongoing)
- scenario: A keyHeld action commits a replayable edit and enables its keyboard invocation when no pointer point is supplied. Ranking offers the key with no point, but buildInvocationCtx supplies the origin as a convenience for the invoker. Adjustment then asks the enabled gate at the origin and can reject the same edit.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/invocationCtx.ts
- size: design
- cause: replay captures invoker coordinates in place of ranking inputs
- confidence: sure

## A replacement action can authorize replay of its predecessor
- where: packages/routing/src/interactions/actions/scopeOperationHost.ts:47 (createScopeOperationHost)
- scenario: A replayable drag commits, then another descriptor is registered under the same action ID. Even an enabled immediate command under that ID satisfies admits. Adjusting the panel undoes the edit and calls the previous drag handle's replay with the deps it captured under the old registration.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts
- size: design
- cause: replay admission checks the live ID without checking the original registration
- confidence: sure

## A role moved to Ctrl can still reject Ctrl on Mac
- where: packages/routing/src/interactions/actions/modifierRoles.ts:65 (withRoleMods)
- scenario: A binding allows Shift and the platform modifier with { shift: 'optional', mod: 'optional' }, and a tuning moves its Shift role to Ctrl. On Mac the widened binding still forbids Ctrl at the press because the mod entry suppresses widening both physical keys even though it applies only to Meta there.
- evidence: read
- severity: medium
- size: design
- cause: platform modifier treated as constraining both physical keys
- confidence: sure

## Removing a canvas can send keys and toolbar commands to different canvases
- where: packages/routing/src/interactions/actions/scopeNode.ts:71 (ScopeNode.leaf)
- scenario: Mount sibling canvases A, B and C in that order, then activate C, B and A. When A unmounts, key ownership falls back to B, but the root registry falls back to newest-mounted C. A keyboard shortcut and a toolbar command can edit different documents.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/keyOrder.ts, packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: mount-order fallback differs from activation-order fallback
- confidence: sure

## A shared binding object can route two live callbacks to the same key slot
- where: packages/routing/src/interactions/actions/useCommand.ts:146 (live)
- scenario: Two binding entries initially share an opts object with a params thunk. On the next render each supplies a separate object with its own thunk and the same fields. The keys compare equal and stay registered, but both wrappers consult the first entry's latest thunk, so the second key runs the wrong variant.
- evidence: read
- severity: medium
- size: function
- cause: memoized copies conflate distinct paths to a shared object
- confidence: sure

## A shared UI control can keep editing the previously active canvas
- where: packages/routing/src/interactions/actions/useOngoingAction.ts:64 (useOngoingAction)
- scenario: A toolbar slider under a root provider opens an edit on canvas A. Canvas B becomes active while A's UI control remains alive. The slider's next input still updates A because its action ID and root registry object are unchanged, while a fresh begin through that registry would open on B.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx, packages/routing/src/interactions/actions/registry.ts
- size: design
- cause: control reuse checks registry identity without its resolved scope
- confidence: likely

## A gesture panel can capture the next run's settings
- where: packages/routing/src/interactions/actions/lastOperation.ts:302 (LastOperationKeeper.ongoing)
- scenario: A replayable drag resolves a live binding setting in onEnd, commits with it, then advances the tool's setting for the next drag. The keeper resolves the thunk after onEnd returns and shows the advanced value. Editing another field replays with that value and changes a setting the user left alone.
- evidence: read
- severity: medium
- size: design
- cause: parameter thunks are reread after the commit
- confidence: sure

## A proposed node type rejects inline fields that the preview supports
- where: packages/routing/src/interactions/actions/proposedNode.ts:6 (ProposedNode)
- scenario: A consumer declares a proposed group with a contextual ProposedNode literal and adds hidden or clipFromPose, as the interface documentation describes for scene add specs. TypeScript rejects the excess property even though the scene's proposed-node renderer forwards these fields.
- evidence: read
- severity: low
- size: design
- cause: documented scene fields are missing from the public type
- confidence: sure

## Tuning a preview loses its method receiver
- where: packages/routing/src/interactions/actions/tuning.ts:149 (wrapParams)
- scenario: An action implements preview as an object method and uses this.id to identify its overlay. showPreview invokes the method with the action receiver. After applying a params tuning, the wrapper calls the original method as a bare function, so it throws and the registry shows no preview.
- evidence: read
- severity: low
- size: function
- cause: callback wrapper discards the receiver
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

<!-- done: 9 findings, files read: 19 -->
