## A held preview runs a replacement action with the original action’s dependencies
- where: packages/routing/src/interactions/actions/holdPreview.ts:73 (holding)
- scenario: Press a pathfinder preview key, then register a replacement for the held action that requires a different dep before releasing the key. Release resolves the replacement, but reads its eligibility and calls its predicate and invoker with the press-time bag built for the old descriptor. The new dep is missing in production and reading it can throw in development. The replacement should be checked and run with the deps it declares.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: live descriptor paired with press-time dependency bag
- confidence: sure

## A replacement settings gesture starts with deps captured before the previous gesture commits
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:279 (ActionsNode.registry.begin)
- scenario: A settings action reads a dep source that returns the current selection snapshot. Call begin twice for the action, with the first handle's commit updating that selection. The dispatcher commits the first handle and calls admit, which reads the new selection and allows the second handle. The second handle's start still receives the old snapshot, so it can initialize or edit the previous selection. Admission and start should use the same post-commit deps.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts, packages/routing/src/interactions/dispatcher/dispatcherApi.ts
- size: design
- cause: dependency capture precedes auto-commit
- confidence: sure

## A shortcut chip suppresses distinct non-ASCII keys in an any-of binding
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:47 (keySpecShortcuts)
- scenario: A German keyboard binding declares { kind: 'key', key: ['ö', 'ä'] } to accept either key. The matcher accepts both ordinary unmodified keystrokes, but the menu shows only Ö. The two letters occupy different keys and should get separate chips. The non-ASCII rule also makes the display depend on which alternative is listed first when only one is ASCII.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/usLayout.ts
- size: function
- cause: non-ASCII character treated as proof of a shared keycap
- confidence: sure

## Distinct variants can generate the same registry item key
- where: packages/routing/src/interactions/actions/actionItems.ts:46 (actionItems)
- scenario: Register doc:align with variant left and doc with variant align:left. Both action ids are legal and each variant key is unique within its action. Both entries become doc:align:left. Menu lookup tries the first colon first, so that key always selects the variant of doc and cannot name the variant of doc:align. Neither action is registered under doc:align:left, so the documented standalone-action precedence does not address this collision.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: ambiguous delimiter in compound variant key
- confidence: sure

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
