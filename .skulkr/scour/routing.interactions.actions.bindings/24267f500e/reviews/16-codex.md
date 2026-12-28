## A held action drops its target's tuned view when checking UI admission
- where: packages/routing/src/interactions/actions/holdPreview.ts:66 (holding)
- scenario: Tune an immediate action with `{ viewId: 'minimap' }` and give it an eligibility rule that accepts only that view. With the main view in the rule context, triggering the action picks the tuned minimap view and succeeds. Beginning its registered hold without explicit params copies the rule but exposes an invoker with no link to the target's tunings. Admission asks the rule about the main view and refuses the hold.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx, packages/routing/src/interactions/actions/runGates.ts
- size: design
- cause: target invocation defaults missing from hold gate resolution
- confidence: sure

## An enabled method loses its descriptor receiver in registry and chrome checks
- where: packages/routing/src/interactions/actions/actionEnabled.ts:89 (checkEnabledCarrying)
- scenario: Declare an action with `requires: ['selection']` and a method-style `enabled(deps) { return deps?.selection || this.id === 'always' ? true : 'selection-required'; }`. With no selection, checks in chrome call the extracted function with an undefined receiver and report predicate-threw, even though calling the method on the descriptor succeeds for the always action. The registry's run gate also calls the predicate detached.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/runGates.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: line
- cause: detached method call
- confidence: sure

## A dep-provider switch leaves action-state subscriptions on the old registry
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:203 (ActionsNode.subscribe)
- scenario: Mount a standalone ActionsProvider beneath a DepRegistryScope that initially inherits an outer registry. Keep the action and a subscribed toolbar mounted while switching the dep scope to isolate. ActionsScope updates its dep ref and subsequent triggers read the isolated registry. The existing subscription only rebinds on an action-tree notice, so changes published by the isolated dep registry do not refresh that subscriber until an unrelated action-tree change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacing context deps does not notify scope subscribers
- confidence: sure

## Variant chips omit shortcuts whose array params are declared separately
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:149 (paramsMatch)
- scenario: Define an export variant with `params: { formats: ['pdf', 'svg'] }` and a key binding that declares the same two formats in its own array. The binding runs that export, but the variant displays no shortcut and the binding description falls back to the generic action label. Matching descends into plain objects and compares arrays by identity, whereas binding parameter equality in sameParams treats those arrays as equal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reference equality for array-valued variant params
- confidence: sure

## DepRank documents inheritance across a scope that resets the rank
- where: packages/routing/src/interactions/actions/depRegistry.tsx:60 (DepRank)
- scenario: Follow the component documentation by placing DepRank at rank 2 above InputScope, then register a default source inside the scope and another source there with explicit rank 1. The explicit rank 1 wins because the new scope starts unranked. The component says every registration beneath it inherits rank 2 unless another rank is named, but inputScope.rank.test.tsx explicitly expects a fresh rank inside InputScope.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rank documentation omits the scope boundary
- confidence: sure

## Releasing a held action checks an old point against fresh params
- where: packages/routing/src/interactions/actions/holdPreview.ts:92 (holding)
- scenario: Begin a UI-driven hold with its hold id tuned by a params thunk that supplies a world point. Move that point from one eligible segment to another before committing. The release resolves the thunk again and hands the new point to the action as params, but enabled still receives the point captured at start. If the old segment disappears while the new one is valid, the commit is suppressed even though running with the new params is allowed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release refreshes params but retains the start point for the gate
- confidence: sure

## Last-operation replay for a root shortcut uses a different tuning scope from its run
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:129 (lastOperationHost)
- scenario: Register an immediate action with a params form and default shortcut at the root. Tune its amount to 2 there and to 5 in the active canvas, and install a root dispatcher listening to its own actions. That shortcut takes the root's own descriptor and runs with amount 2. Its last-operation host records the root's tuning, but on replay resolves the descriptor in the active canvas. If the canvas shadows the same id, editing the recorded operation invokes the canvas's replacement action instead of replaying the root action that created the history entry.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeOperationHost.ts
- size: function
- cause: last-operation host combines its own tunings with active-scope action resolution
- confidence: sure

## Files read

packages/routing/src/interactions/actions/ActionsProvider.tsx
packages/routing/src/interactions/actions/action.ts
packages/routing/src/interactions/actions/actionEnabled.ts
packages/routing/src/interactions/actions/actionForm.typetest.ts
packages/routing/src/interactions/actions/actionIcon.typetest.ts
packages/routing/src/interactions/actions/actionIds.ts
packages/routing/src/interactions/actions/actionItems.ts
packages/routing/src/interactions/actions/actionScope.ts
packages/routing/src/interactions/actions/actionSettings.ts
packages/routing/src/interactions/actions/actionShortcuts.ts
packages/routing/src/interactions/actions/actionTags.ts
packages/routing/src/interactions/actions/activeToolContext.tsx
packages/routing/src/interactions/actions/betweenGestures.ts
packages/routing/src/interactions/actions/binding.ts
packages/routing/src/interactions/actions/bindingOpts.ts
packages/routing/src/interactions/actions/bindingOverrides.ts
packages/routing/src/interactions/actions/buildDeps.ts
packages/routing/src/interactions/actions/defineAction.ts
packages/routing/src/interactions/actions/depNode.ts
packages/routing/src/interactions/actions/depRegistry.tsx
packages/routing/src/interactions/actions/handleWith.ts
packages/routing/src/interactions/actions/holdPreview.ts
packages/routing/src/interactions/actions/inputScope.tsx

<!-- done: 7 findings, files read: 23 -->
