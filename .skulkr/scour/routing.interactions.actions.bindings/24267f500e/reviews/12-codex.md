## Action availability subscribers stay attached to the old dependency registry after a provider swap
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:203 (ActionsNode.subscribe)
- scenario: Mount an ActionsProvider under a DepRegistryScope with an outer dependency provider, then toggle the DepRegistryScope's isolate prop. The ActionsProvider keeps the same node and registry, but replaces the dep registry read through depRegRef. An existing ActionScope subscriber remains attached to the old registry until an unrelated action-tree change. A selection change published by the new registry can therefore leave action availability stale.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/depRegistry.tsx
- size: function
- cause: dependency registry identity changes without an action-tree notification
- confidence: sure

## Held shortcuts omit the modifier state their immediate action would receive
- where: packages/routing/src/interactions/actions/holdPreview.ts:60 (heldParams)
- scenario: Bind an immediate action that branches on params.mods.shift to a Shift-held shortcut through holdPreview. The press context already has the modifier state, but neither the preview nor the committed run receives it, so the action takes its unshifted branch. Immediate dispatch supplies params.mods on held-key input too.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hold parameters forward view and binding options only
- confidence: sure

## Alternate non-ASCII shortcut keys disappear from the shortcut display
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:62 (keySpecKeycaps)
- scenario: Declare a key binding with key: ['é', 'à'] and mods: { alt: 'optional' } to let either accented key run the action with or without Alt. The matcher accepts either spelling. The shortcut display lists only é because it treats every non-ASCII character after the first as an Alt spelling of that first key, even when both work without Alt.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Alt-spelling heuristic applied to unrelated keys
- confidence: sure

## Equivalent key spellings produce duplicate shortcut chips across bindings
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:117 (distinctShortcuts)
- scenario: Give an action one default key binding using key: 'Space' and another phase-specific binding using key: ' '. Both match the same Space key, but the action renders two chips. The key matcher normalizes both through eventKeyName, and the per-spec deduplicator does the same through usKeycapOf.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cross-binding deduplication folds case without normalizing key aliases
- confidence: sure

## Array-valued variant params lose their shortcut when allocated separately
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:149 (paramsMatch)
- scenario: Define an export variant with params { formats: ['pdf', 'svg'] } and a keyboard binding that supplies the same two formats in a separate array literal. The key runs that export, but the variant shows no chip and boundVariant cannot name it. The routing comparator sameParams treats those arrays as equal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: variant comparison stops at array identity
- confidence: sure

## An explicit params type can contradict a known action id's schema
- where: packages/routing/src/interactions/actions/defineAction.ts:77 (defineAction)
- scenario: Call defineAction<'flip', { axis: number }> and implement run using params?.axis?.toFixed(). The declaration typechecks even though the schema for flip gives axis the values 'x' and 'y'. A typechecked registry.trigger('flip', { axis: 'x' }) can then throw inside run. The explicit params type is documented for runtime ids that have no schema entry.
- evidence: read
- severity: low
- fix:
- size: design
- cause: explicit params generic is unconstrained for known ids
- confidence: sure

## A retained dependency decorator can still call a released source
- where: packages/routing/src/interactions/actions/depNode.ts:65 (DepNode.registry.get)
- scenario: Core's entered-group source decorates insertInto with get: () => below()?.get() ?? dep.get(). Start an Insert drag while a temporary insertInto source is below that decorator, then release the temporary source before pointer-up. The Insert session calls the captured decorator's get again when it chooses its commit parent, and below still calls the released source from the stack captured at the press. If that source still names an existing group, the insertion can land there after its override has been removed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: saved below thunk closes over a snapshot of the source stacks
- confidence: sure

## UI-started holds lose the held action's tuned gate location
- where: packages/routing/src/interactions/actions/holdPreview.ts:68 (holding)
- scenario: Tune an immediate action with params { viewId: 'minimap' } and give it an eligible rule requiring that view. A direct trigger without explicit params resolves the tuning's view and runs. Begin its registered hold without explicit params and admission asks eligibility with no view, so it refuses. The wrapper copies the target's rule but the hold's new invoker carries no link to the target's tuned invocation params.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: hold admission reads the wrapper's params instead of the target's resolved params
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

<!-- done: 8 findings, files read: 23 -->
