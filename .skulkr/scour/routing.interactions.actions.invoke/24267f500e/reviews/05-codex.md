## Adjusting an operation to a no-op leaves its superseded edit available to Redo
- where: packages/routing/src/interactions/actions/lastOperation.ts:230 (LastOperationKeeper.adjust)
- scenario: Adjust a one-entry gesture until its replay makes no change and pushes no entry. The adjustment succeeds and clears the keeper's entry id, but undo moved the previous version to the redo stack. Redo now restores the superseded edit even though the panel accepted the no-op as its replacement.
- evidence: read
- severity: medium
- fix: packages/history/src/journal.ts
- size: design
- cause: successful replacement relies on a new push to invalidate redo
- confidence: sure

## A tree can resolve through a yoke with no canvas under it
- where: packages/routing/src/interactions/actions/scopeNode.ts:86 (ScopeNode.empty)
- scenario: Mount a canvas scope alongside a newer yoke containing another yoke. When the inner yoke's last canvas unmounts, the outer yoke still has a child and wins fallback lookup. Traversal stops at the outer yoke and root chrome resolves there instead of reaching the remaining canvas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: emptiness checks immediate child count instead of reachable scopes
- confidence: sure

## Role widening misreads platform-specific admission of Mod
- where: packages/routing/src/interactions/actions/modifierRoles.ts:47 (admitted)
- scenario: On macOS a drag explicitly admits Meta and its action declares a Mod role. Rebind the role to Shift and press Shift before dragging. The original Meta rule admits the physical key for Mod on that platform, but admitted requires both Meta and Ctrl to be allowed, leaving Shift forbidden.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/walk.ts
- size: function
- cause: original role admission ignores which physical key Mod resolves to
- confidence: sure

## Layered tuning can give the action different params from the registry's lookup
- where: packages/routing/src/interactions/actions/tuning.ts:74 (wrapInvoker)
- scenario: An outer tuning sets brush to { opacity: 0.5 }, an inner tuning resets brush to null, and a binding gives brush: { size: 10 }. paramsOf folds in precedence order and returns brush with size only. Invocation wraps the inner tuning around the outer one, so the binding replaces null before the outer wrapper sees it and the outer opacity leaks back. The same merge order affects tuned predicates and previews.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: nested wrappers regroup a non-associative merge
- confidence: sure

## A tuning's nested fields disappear when the action declares a sibling in the same group
- where: packages/routing/src/interactions/actions/tunedForm.ts:30 (formWith)
- scenario: A tuning adds stroke.width and the action declares stroke.color in its own stroke group. The last-operation form replaces the entire tuning group at stroke, so width cannot be adjusted even though no action leaf overrides that path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shallow merge treats groups as leaves
- confidence: sure

## Adding a tab or section form drops its declared presentation mode
- where: packages/routing/src/interactions/actions/tunedForm.ts:26 (formWith)
- scenario: A tuning contributes a schema marked as a tab or fragment to an action with no own form. The merged form removes as and takes the depth-dependent default presentation. The stated conversion applies to tool-option bars, but the code removes every presentation mode.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional removal of the as field
- confidence: sure

## Capturing a gesture's effective params drops sibling fields in nested groups
- where: packages/routing/src/interactions/actions/lastOperation.ts:319 (LastOperationKeeper.ongoing)
- scenario: A replayable gesture gets stroke.width from its tuning and reports only stroke.color from the edited node through handle.params(). The action uses both, but the recorded stroke group contains only color. The panel shows width's schema default and submits that default when adjusting color.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shallow overlay replaces the resolved params group
- confidence: sure

## A UI update that omits a field records its superseded start value
- where: packages/routing/src/interactions/actions/lastOperation.ts:319 (LastOperationKeeper.ongoing)
- scenario: Begin a replayable UI action with { width: 8, opacity: 0.5 }, then update it to { opacity: 0.8 }. The action receives the new params in place of the previous set and can use its default width, but begin also copied the initial params to opts. The keeper overlays the latest update on those stale opts and records width 8, so an opacity adjustment replays at the wrong width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: UI start opts are reused as defaults for replacement updates
- confidence: sure

## Position-gated gestures are replayed through a gate with no gesture position
- where: packages/routing/src/interactions/actions/lastOperation.ts:327 (LastOperationKeeper.ongoing)
- scenario: A drag action whose enabled predicate requires a press point in a particular region starts there and commits a replayable entry. Its params contain only form fields. Adjusting the entry checks the live action with no position because replay admission derives it from params.world, so the gate refuses, the old entry is redone, and the panel disappears. A view-dependent gate likewise loses its view.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: replay admission substitutes command context for captured gesture context
- confidence: sure

## Registering the same params object again fails to restore its precedence
- where: packages/routing/src/interactions/actions/tuning.ts:72 (wrapInvoker)
- scenario: Register a shared { axis: 'x' } defaults object in the root scope, { axis: 'y' } in an inner scope, and reuse the shared defaults object in a later tuning in that inner scope. paramsOf reports x, but the invoker still runs y because the latest registration is suppressed by the root wrapper carrying the same object. wrapParams has the same suppression for predicates and previews.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: params identity doubles as tuning registration identity
- confidence: sure

## Adjust can undo one document's edit and rerun it in another document
- where: packages/routing/src/interactions/actions/lastOperation.ts:199 (LastOperationKeeper.adjust)
- scenario: In a mounted input scope, run an adjustable immediate command against document A, then replace the scope's history and editing deps with document B's while leaving A's history intact. The guard checks only A's history and passes. Adjust undoes A's entry and reruns the command using B's live deps, leaving a new edit in B and no replacement in A.
- evidence: read
- severity: high
- fix:
- size: function
- cause: adjustment validates the captured stack without comparing the live host history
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
