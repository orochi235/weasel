## A replacement enabled predicate loses the params supplied by earlier tunings
- where: packages/routing/src/interactions/actions/tuning.ts:165 (tuneOnce)
- scenario: Register a root tuning supplying `axis: 'y'`, then a canvas tuning supplying an `enabled` predicate that admits the action when its params say `axis === 'y'`. Invoke from the canvas without an explicit axis. The predicate sees no axis and can refuse a run whose invoker would receive `axis: 'y'`. Giving the canvas tuning unrelated params still loses the root axis.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacing the predicate discards its accumulated param wrappers
- confidence: sure

## A preview-only action ignores the tuned view unless it also declares an enabled predicate
- where: packages/routing/src/interactions/actions/tuning.ts:128 (invokedParams)
- scenario: Register a preview-only action with an eligibility rule that allows preview in a named view and tune its `viewId` to that view. Call registry `preview` without passing a view. The preview callback is wrapped with the tuning, but eligibility checks the default view because there is neither an invoker nor an enabled wrapper to read. Adding an always-true enabled predicate changes whether the same preview is eligible.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/runGates.ts
- size: function
- cause: invocation params are inferred from optional callbacks other than preview
- confidence: sure

## Last-operation replay of an immediate drop loses its carried items at the enabled gate
- where: packages/routing/src/interactions/actions/lastOperation.ts:245 (wrap)
- scenario: Bind an immediate import action with a params form to drop, gate it on receiving a file in `carried.items`, and have it commit one history entry. The drop runs and opens the panel. Adjusting its import option reruns through the programmatic gate with no carried argument, even though the original drop had one, so the adjustment is refused and the panel closes.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeOperationHost.ts, packages/routing/src/interactions/dispatcher/inputFacts.ts
- size: design
- cause: immediate replay drops the original gesture gate context
- confidence: sure

## The action-binding validation error recommends another rejected phase
- where: packages/routing/src/interactions/actions/registry.ts:174 (validateActionBindings)
- scenario: Register an action default binding with `phase: 'engaged'`. The error recommends using `'*'`. Replacing the phase with that bare wildcard throws the same error, since the shorthand still uses the owner channel. The wildcard atom list `[{ channel: '*', phase: '*' }]` is accepted, as is omitting the phase for an unconditional binding.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the error conflates a bare phase with a wildcard channel
- confidence: sure

## Replacing a tuning during a drag can make the panel record params the drag never used
- where: packages/routing/src/interactions/actions/lastOperation.ts:310 (ongoing)
- scenario: Start an insert drag with a tuning that supplies one fill and replace the tuning with a different fill before release. The in-flight invoker's wrapped binding params still use the tuning captured at start. The keeper resolves the same raw binding against the current registry at release, so it displays the replacement fill and can apply that fill when the user adjusts a different field. The held values should come from the tuning layers the committing handle actually used.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/tuning.ts
- size: function
- cause: release-time capture resolves the registry's current tuning stack instead of the in-flight invoker's
- confidence: sure

## Starting a journal leaves the previous history operation advertised as adjustable
- where: packages/routing/src/interactions/actions/lastOperation.ts:344 (hold)
- scenario: Run a parameterized command on the main history, then start a journal and make an edit inside it. The held operation observes only main-history steps, and opening or editing the journal produces none there. The panel still exposes the previous command, but its next adjustment fails the stack check and dismisses the operation. The panel should stop offering an adjustment as soon as the active stack makes it unavailable.
- evidence: read
- severity: low
- fix: packages/history/src/history.ts, packages/history/src/journalSlot.ts
- size: design
- cause: the keeper has no notification for a journal opening over its stack
- confidence: sure

## Immediate replay lets newer tuning defaults fill fields absent from the captured run
- where: packages/routing/src/interactions/actions/scopeOperationHost.ts:49 (createScopeOperationHost)
- scenario: Run a command with a tuned `style: { color: 'red' }` and a form for an unrelated dimension. Expand the style tuning to also supply an opacity while the operation remains held. Adjust the dimension. The keeper supplies the captured style, but the tuned invoker merges it over the current defaults by leaf, so the replacement unexpectedly acquires the new opacity. The rerun should preserve the params the first invocation resolved apart from the edited form values.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/actions/tuning.ts, packages/routing/src/interactions/actions/runGates.ts
- size: design
- cause: captured resolved params go back through the current tuning merge as an ordinary override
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

<!-- done: 7 findings, files read: 23 -->
