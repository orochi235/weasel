## Switching the dep registry leaves action-scope subscribers attached to the previous registry
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:203 (ActionsNode.subscribe)
- scenario: A standalone ActionsProvider is rendered under a DepRegistryScope that switches its isolate prop while keeping the same ActionsProvider and action-scope subscriber mounted. The provider updates the registry ref that depsOf reads, but the subscription only reconnects on actions-tree changes. Updates in the newly selected dep registry are missed, and updates in the previous one can still refresh chrome.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dep registry identity changes without an actions-tree notification
- confidence: likely

## Enabled predicates lose their action receiver while active predicates keep it
- where: packages/routing/src/interactions/actions/actionEnabled.ts:88 (checkEnabledCarrying)
- scenario: An Action object defines a pure enabled() method that returns true when this.id matches an allowed id and uses the same check in active(). checkActive calls the method on the action and returns true, while checkEnabled calls the extracted function with no receiver and reports predicate-threw. The registry and gesture dispatcher also call the enabled method without its receiver.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/actions/runGates.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: function
- cause: unbound predicate methods
- confidence: sure

## Aliases for one key produce duplicate shortcut chips across bindings
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:117 (distinctShortcuts)
- scenario: An action has two raw key specs, one naming Esc and one naming Escape. Both match the same Escape event and the shortcut projection promises one chip for duplicate keys. The token lowercases each spelling without applying the matcher's alias normalization, so both chips survive. The same happens for Space and a literal space.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shortcut deduplication skips key alias normalization
- confidence: sure

## Array-valued variant params lose their shortcut when the binding builds an equal array
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:153 (paramsMatch)
- scenario: A variant declares params { formats: ['png', 'svg'] }, and its key binding returns a fresh { formats: ['png', 'svg'] } from its params thunk. Both invoke the same export, and sameParams treats the two bindings as equivalent when comparing their params. The variant shortcut matcher compares the arrays by identity, so the menu loses the chip and the keymap falls back to the generic action label.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shortcut matching uses identity for array-valued params
- confidence: sure

## A UI-driven hold ignores the target action's tuned point and view when checking gates
- where: packages/routing/src/interactions/actions/holdPreview.ts:74 (holding)
- scenario: Tune an immediate action with { world: { x: 20, y: 30 }, viewId: 'detail' } and give it an enabled predicate that requires that point and view. Direct trigger without explicit params asks enabled at the tuned location and succeeds. Register its hold and call begin with no params. The hold copies enabled but its invoker does not expose the target's tuning to the registry's admission checks, so enabled is asked with no point or view and the hold never starts. The hold's own preview and release gates likewise derive location from the hold's raw params.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: live hold copies the target gate but loses its invocation location
- confidence: sure

## A live dependency wrapper keeps calling lower sources after their release
- where: packages/routing/src/interactions/actions/depNode.ts:99 (readFrom)
- scenario: Begin drawing while a lower-ranked insertInto source names a symmetry container and the entered-group source delegates to it through below. During the drag, release the lower source while the container still exists. The insert session calls insertInto.get() again to find its live parent, but the returned wrapper's below still reads the released source from the original stack. The drag can snap or commit in the symmetry container after the source that selected it has left.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: deferred below callback captures immutable source stacks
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

<!-- done: 6 findings, files read: 23 -->
