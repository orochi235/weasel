## ProposedNode rejects scene fields its contract says it accepts
- where: packages/routing/src/interactions/actions/proposedNode.ts:6 (ProposedNode)
- scenario: A gesture author explicitly types a proposed group as ProposedNode and gives its literal a clipFromPose or hidden field, as the interface documentation suggests. TypeScript rejects the excess field although AddNodeSpec accepts it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/proposedNode.ts
- size: design
- cause: preview contract omits scene node fields
- confidence: sure

## Rebinding a role to Ctrl can fail on Mac when the binding names mod
- where: packages/routing/src/interactions/actions/modifierRoles.ts:63 (withRoleMods)
- scenario: A drag allows a role's default Shift and declares mod optional. Rebind the role to Ctrl. On Mac, mod covers Cmd, and the matcher still forbids Ctrl. The drag therefore cannot start with its newly configured role held. The same problem affects rebinding to Cmd on a Ctrl-mod platform.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/modifierRoles.ts
- size: function
- cause: platform-relative field treated as naming both physical keys
- confidence: sure

## Role rebinding overlooks a default physical key admitted through mod
- where: packages/routing/src/interactions/actions/modifierRoles.ts:47 (admitted)
- scenario: On Mac a drag declares mod optional and its action declares a Meta role. A press with Cmd down reaches the drag. Rebinding that role to Shift should also let the drag start with Shift held, but admitted only checks the literal meta field and widening never runs.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/modifierRoles.ts
- size: function
- cause: admission for physical keys ignores platform mod
- confidence: sure

## A keyboard operation is rechecked at the world origin during adjustment
- where: packages/routing/src/interactions/actions/lastOperation.ts:286 (LastOperationKeeper.ongoing)
- scenario: An ongoing key-held action with a replayable edit admits keyboard use when its enabled callback receives no point. The dispatcher offers the key without a point, then builds an invocation context with world set to {x: 0, y: 0}. The keeper saves that fallback as the offer point. Adjusting the result rechecks the gate at the origin, refuses the adjustment, restores the original edit and dismisses the panel.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/invocationCtx.ts
- size: design
- cause: invocation fallback loses point presence
- confidence: sure

## Two command shortcuts can resolve params from the same shortcut after a rerender
- where: packages/routing/src/interactions/actions/useCommand.ts:146 (live)
- scenario: Give two keys separate bindings that share one opts object with a params thunk. On a later render give each binding its own opts object with a different params thunk, leaving other values equal. sameKeys retains the original list, and live reused the first binding's copy of opts for both bindings. Pressing the second key now calls the first key's thunk.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/useCommand.ts
- size: function
- cause: cloning memoizes across distinct live lookup paths
- confidence: sure

## A UI update loses the action's declared params type
- where: packages/routing/src/interactions/actions/invoker.ts:251 (OngoingHandle.onMove)
- scenario: An ongoing opacity action declares a param type with numeric opacity. start sees numeric ctx.params.opacity, but implementing onMove to use the same field sees unknown because its InvocationCtx falls back to Record<string, unknown>. The typed UI update path should preserve the action's param type just as start does.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/actions/invoker.ts
- size: design
- cause: handle callback drops its generic parameter
- confidence: sure

## An open UI edit survives a registry change and can finish on the previous canvas
- where: packages/routing/src/interactions/actions/useOngoingAction.ts:89 (useOngoingAction)
- scenario: A mounted control has a live edit on canvas A. Its provider switches to canvas B's registry while keeping the control and its action id, and A stays mounted. The effect only tracks the id, so the edit remains open on A. A subsequent commit with no params or cancel ends A's edit even though the control now addresses B. A target change should finish the visible edit on the previous target at the transition, as an action-id change does.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/useOngoingAction.ts
- size: function
- cause: lifetime cleanup keys on action id alone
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

<!-- done: 7 findings, files read: 19 -->
