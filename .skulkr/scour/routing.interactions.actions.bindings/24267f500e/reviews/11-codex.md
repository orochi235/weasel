## A held shortcut runs a replacement action with the original action's dependencies
- where: packages/routing/src/interactions/actions/holdPreview.ts:80 (holding)
- scenario: Press the held shortcut for an immediate action that requires selection, then mount a replacement descriptor under the same id that also requires history before releasing the key. The release resolves the replacement but gives its gate and invoker the original selection-only bag. Reading history throws in development and yields undefined in production. The replacement needs the dependencies it declares. The same issue affects the eligibility check at line 79 when only the replacement declares a rule.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: Live descriptor resolution paired with a press-time dependency bag
- confidence: sure

## Distinct non-ASCII shortcut alternatives are omitted from shortcut chips
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:47 (keySpecShortcuts)
- scenario: Bind one action to a key spec with alternatives ['a', 'ф'] so users of either keyboard layout can invoke it. Both alternatives are accepted by routing, but the display emits only 'a', because it treats every subsequent non-ASCII character as a spelling of the first key. The Cyrillic alternative is a separate accepted key.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Character range used to infer physical key aliases
- confidence: likely

## A second UI scrub starts with dependencies captured before the first scrub committed
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:283 (ActionsNode.registry.begin)
- scenario: Begin an ongoing settings action whose selection source returns the current selection snapshot. Its first handle selects the item it edited when it commits. Begin the same action again while that handle is open. The dispatcher auto-commits the first handle, and the second admission sees the new selection, but the second start receives the old selection bag and can edit the previously selected item. Admission and start should use the same post-commit dependency values.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatcherApi.ts, packages/routing/src/interactions/dispatcher/uiOngoing.ts
- size: design
- cause: Dependency snapshot built before auto-commit and retained across readmission
- confidence: sure

## A settings action can declare variants even though the two presentation modes are incompatible
- where: packages/routing/src/interactions/actions/action.ts:82 (ActionPresentation)
- scenario: Add a settings form to a variant-based action such as an alignment action as it gains an offset setting. The declaration typechecks with both fields. actionItems expands it into direction rows, each still carrying the shared settings descriptor, so a surface that selects the form when settings exists turns the direction rows into form openers. The descriptor should reject the combination its contract excludes.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/actions/defineAction.ts
- size: design
- cause: Mutually exclusive presentation fields are independently optional
- confidence: likely

## Files read

packages/routing/src/interactions/actions/ActionsProvider.tsx
packages/routing/src/interactions/actions/action.ts
packages/routing/src/interactions/actions/actionEnabled.ts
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

<!-- done: 4 findings, files read: 22 -->
