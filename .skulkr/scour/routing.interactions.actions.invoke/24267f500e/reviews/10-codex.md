## An immediate replacement under the same id can authorize replay of a retired gesture
- where: packages/routing/src/interactions/actions/lastOperation.ts:309 (LastOperationKeeper.ongoing)
- scenario: Finish a replayable gesture, then register an immediate command at its id through the registry's documented stacked registration. Adjusting the old panel asks the replacement's gates, which can admit it, then invokes the retired gesture's replay with captured deps. The new command should not authorize a gesture it cannot start.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeOperationHost.ts
- size: function
- cause: replay admission checks the id without checking invocation timing
- confidence: sure

## Reused binding objects can pin the second command shortcut to the first shortcut's callback
- where: packages/routing/src/interactions/actions/useCommand.ts:146 (live)
- scenario: Register two different shortcuts with a shared options object containing a params thunk. On rerender supply separate options whose thunks choose different variants. sameKeys accepts both positions, so the registered array stays stable. Its two bindings share the options copy made for the first position, so firing the second shortcut reads the first shortcut's latest params.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clone cache keys by object identity even for path-dependent callbacks
- confidence: sure

## A keyboard gesture is offered at the world origin during adjustment
- where: packages/routing/src/interactions/actions/lastOperation.ts:286 (LastOperationKeeper.ongoing)
- scenario: Bind an ongoing command to keyHeld and let it edit the current selection on release. Its enabled predicate accepts a keyboard invocation with no point and checks a hit for pointer invocations. The dispatcher offers the key with an undefined point, but builds the invoker context with a fallback world point of (0, 0). Adjust uses that fallback as the original gate point, so a command that ran on the selection can refuse its own adjustment.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/invocationCtx.ts, packages/routing/src/interactions/actions/invoker.ts
- size: design
- cause: reconstructing gate input from invocation geometry
- confidence: sure

## Tool params are read after the gesture has already committed
- where: packages/routing/src/interactions/actions/lastOperation.ts:303 (LastOperationKeeper.ongoing)
- scenario: Tune insert's fill to alternate between two colors based on the number of nodes on the layer, and draw with a tool whose insert tuning supplies a fill field in the panel. commitInsert resolves the fill before adding the node. The keeper resolves it after onEnd, when the count has changed. The panel shows the next fill, and adjusting another field can replay the insert with that fill.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/tuning.ts
- size: design
- cause: post-commit reconstruction of live parameters
- confidence: likely

## A proposed node cannot declare the drawing fields its type documents
- where: packages/routing/src/interactions/actions/proposedNode.ts:6 (ProposedNode)
- scenario: Define a typed ProposedNode for a clipped insert preview and put clipFromPose in its object literal, as the interface documentation describes. TypeScript rejects that property, as it does hidden and copiesFromPose. A pretyped AddNodeSpec with a required id can carry extra fields structurally and the renderer spreads them into the node, so callers lose the declared drawing options specifically when authoring a proposal directly.
- evidence: read
- severity: low
- fix:
- size: design
- cause: preview type omits documented draw fields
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

<!-- done: 5 findings, files read: 19 -->
