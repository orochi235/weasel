## An enabled override loses parameter defaults from earlier tunings
- where: packages/routing/src/interactions/actions/tuning.ts:165 (tuneOnce)
- scenario: A canvas supplies a default axis via a root tuning. A nested scope adds an enabled override that checks the axis before allowing the action. For a trigger with no explicit axis, the override receives no axis, even though the invoker receives the root default. The same default should reach both callbacks.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/runGates.ts
- size: function
- cause: replacing the predicate discards its accumulated parameter wrappers
- confidence: sure

## Preview-only actions without an enabled gate lose the tuned view for eligibility
- where: packages/routing/src/interactions/actions/tuning.ts:128 (invokedParams)
- scenario: Register a preview-only action with a per-view eligibility rule and tune its default viewId. Call registry.preview without a viewId. The eligibility lookup uses the unqualified view because the action has neither an invoker nor an enabled callback, while the preview callback receives the tuned viewId. The preview can be refused or shown using the wrong view's rules.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/runGates.ts
- size: function
- cause: parameter introspection omits the preview wrapper
- confidence: sure

## Adjusting an immediate double-click edit checks eligibility at the release instead of the press
- where: packages/routing/src/interactions/actions/lastOperation.ts:245 (LastOperationKeeper.wrap)
- scenario: Bind a parameterized immediate edit to double-click and require a hit on a small target in enabled. The dispatcher gates against the press, so slight pointer drift off the target still allows the edit. Adjusting the resulting operation reruns via trigger-style admission at params.world, the release, so the same gate refuses and the panel closes.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeOperationHost.ts, packages/routing/src/interactions/dispatcher/startGesture.ts
- size: design
- cause: immediate replay discards the original gate point
- confidence: sure

## Adjusting a drop or paste edit loses the payload its gate needs
- where: packages/routing/src/interactions/actions/scopeOperationHost.ts:47 (createScopeOperationHost)
- scenario: A parameterized drop or paste action checks the incoming item kind in enabled before inserting a node. The gesture gate supplies carried.items and the edit lands. Changing its last-operation setting undoes it provisionally, then refuses the replay because enabledFor supplies undefined as carried even though the saved run params contain the items. For an ongoing drop or paste, the held gate facts also omit arrival items.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/dispatcher/startGesture.ts
- size: design
- cause: replay keeps invocation params without the gate's ingestion facts
- confidence: sure

## Clearing a UI update's explicit parameters leaves the old values in the last-operation panel
- where: packages/routing/src/interactions/actions/lastOperation.ts:306 (LastOperationKeeper.ongoing)
- scenario: Begin a parameterized UI edit with an explicit value of 8 over a tuned default of 3. Call the control's supported update() with no argument to let the default drive the preview, then commit. The tuning wrapper supplies 3 to onMove, but the keeper ignores the absent raw params and records 8. A subsequent adjustment of a different field can reapply 8 to an edit that committed 3.
- evidence: read
- severity: medium
- size: line
- cause: only present update bags replace the keeper's previous params
- confidence: sure

## An under tuning also changes the precedence of its enabled override
- where: packages/routing/src/interactions/actions/tuning.ts:194 (underFirst)
- scenario: A root tuning allows an action, and a descendant adds an enabled predicate requiring a selection. The descendant also marks its params as under to provide fallback settings. Ordering the whole descendant tuning before the root tuning makes the root's enabled predicate win, permitting the action with no selection. The under flag declares precedence for params.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: parameter precedence also reorders predicate replacement
- confidence: sure

## A reentrant UI update can make commit end the replacement edit
- where: packages/routing/src/interactions/actions/useOngoingAction.ts:97 (useOngoingAction)
- scenario: A control commits its final slider value through commit(params). Updating that value cancels the current edit synchronously, and the documented onEnded callback reopens the control with a fresh edit. When the outer commit resumes, it ends the new control through ctrlRef, committing an edit that the callback only opened for preview.
- evidence: read
- severity: low
- size: function
- cause: commit ends whichever control is current after update callbacks run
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
