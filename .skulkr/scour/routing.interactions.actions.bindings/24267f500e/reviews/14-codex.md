## Shortcut chips omit distinct international keys when Alt is optional
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:62 (keySpecKeycaps)
- scenario: Bind a key spec to `key: ['é', 'è']` with `mods: { alt: 'optional' }`. On a French keyboard both character keys can fire it with Alt released. The chip list shows only É because an optional modifier is treated as proof that every later non-ASCII key is an alternate spelling of the first.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Infers keycap equivalence from an optional modifier and the character's range
- confidence: sure

## One failed settings read exposes a mutable fallback shared by every action
- where: packages/routing/src/interactions/actions/actionSettings.ts:48 (readActionSettings)
- scenario: An action's settings read throws and a custom settings surface fills a missing fallback field in the returned, writable `values` object. Another action whose read throws receives the first action's field. Each failed read should show empty values.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Returns the same mutable fallback on every failure
- confidence: sure

## Updating a UI-driven hold leaves its original parameters queued for commit
- where: packages/routing/src/interactions/actions/holdPreview.ts:82 (holding)
- scenario: Begin a registered hold through `ActionsRegistry.begin`, as the UI-driven hold test does, then update its control from one operation parameter to another and commit. The dispatcher delivers updates through `onMove`, which the hold never supplies. The original preview stays visible and the commit runs the initial params instead of the ones passed to `update`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Captures the start options and implements only the end hook
- confidence: sure

## A held action can pass its release gate for a different view than it edits
- where: packages/routing/src/interactions/actions/holdPreview.ts:94 (holding)
- scenario: Hold a key routed to the main view for an action whose binding supplies a minimap `viewId` in its params. The underlying action's `enabled` allows the main view and refuses the minimap. On release the wrapper passes the routed main view to `enabled` and the binding's minimap view to `run`. A registry trigger with those same run params refuses the edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Gates the underlying run using the captured input view instead of its effective params
- confidence: sure

## Changing the dep registry above an actions provider strands scope subscribers
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:206 (ActionsNode.subscribe)
- scenario: Subscribe through `actionScopeOf(registry)` under an actions provider, then toggle the enclosing `DepRegistryScope` to isolate. With the same actions provider and no action tree mutations, reads and triggers use the new dep registry through the updated ref. Existing scope subscribers still listen to the old registry, so calling `changed()` on the new registry does not refresh a subscriber's displayed settings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Rebinds the dep subscription only on an action tree notification, which the provider's dep context change never emits
- confidence: sure

## Variant shortcuts disappear when a binding passes an equal array
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:153 (paramsMatch)
- scenario: Declare a move variant with `params: { offset: [10, 0] }` and a keyboard binding whose thunk returns `{ offset: [10, 0] }`. The variant's chip is omitted and the keymap falls back to the action label. The values match on every run, but the independently created arrays fail identity comparison. Dispatcher binding comparison already compares such arrays structurally.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Recurses for plain objects but compares arrays by reference
- confidence: sure

## The enabled predicate docs give the wrong keyboard behavior for disabled palette rows
- where: packages/routing/src/interactions/actions/action.ts:154 (ActionDispatch.enabled)
- scenario: Open the command palette with an enabled row followed by a disabled row and press Down. The docs say keyboard navigation skips the disabled row. The palette intentionally highlights it and exposes its reason, so the docs give the wrong expectation for where the highlight lands.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Predicate documentation predates the palette navigation behavior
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
