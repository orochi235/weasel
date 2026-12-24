## A failed rerun can leave the original edit undone
- where: packages/routing/src/interactions/actions/lastOperation.ts:171 (LastOperationKeeper.adjust)
- scenario: Adjust an operation while a journal is open. A rerun opens a child journal, writes a preview edit, and throws before committing the child. The outer stack watcher sees no step, so recovery calls redo on the outer stack while the child still owns edits. A clean watch on the outer stack does not establish that the rerun left history unchanged.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperationStack.ts
- size: design
- cause: recovery watches only the original stack
- confidence: likely

## Activating an outer canvas leaves root commands pointed at its nested canvas
- where: packages/routing/src/interactions/actions/scopeNode.ts:54 (ScopeNode.activate)
- scenario: Press inside a nested canvas, then on the outer canvas outside the nested canvas. The action registry gives the outer canvas the keys, but activation only sets links above it. The outer canvas still points to its active child, so a root toolbar or palette resolves the nested canvas's commands and deps. The outer canvas should receive the root commands after its own press.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: active-child links cannot represent an explicitly active parent
- confidence: sure

## Two command bindings that shared options keep reading the first binding's thunk after a rerender
- where: packages/routing/src/interactions/actions/useCommand.ts:147 (live)
- scenario: Register two shortcuts with a shared opts object containing a params thunk. On a later render give the two shortcuts separate opts objects with differently captured values. The documented by-content comparison keeps the registration because the shapes and function fields match. The copy of the original shared opts holds a live wrapper for the first shortcut's path, so the second shortcut also runs with the first shortcut's params.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: live function lookup is path-dependent but copied objects are cached by identity
- confidence: sure

## Inline proposed nodes reject fields the API promises to draw
- where: packages/routing/src/interactions/actions/proposedNode.ts:6 (ProposedNode)
- scenario: Extend the typed proposed node in the proposed-node painting fixture with an inline hidden flag, or supply an inline clipFromPose for a proposed group. The fields are supported on scene add specs and forwarded by the proposed tree, but the typed object literal fails excess-property checking. A named AddNodeSpec value with the same fields and an explicit id passes structurally.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: public shape omits supported scene fields
- confidence: sure

## Ongoing action context docs give the wrong dependency contract for controls
- where: packages/routing/src/interactions/actions/invoker.ts:115 (InvocationCtx.deps)
- scenario: A UI slider opened through ActionsRegistry.begin passes the start dependency bag on both update and end. The shared context documents an empty bag on onMove and onEnd, so an action following that description cannot tell that the slider and gesture paths have different contracts.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: gesture-only description on the shared context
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
