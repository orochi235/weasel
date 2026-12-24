## A second UI edit starts with dependencies captured before the first edit commits
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:279 (registry.begin)
- scenario: A UI-driven action reads a selection snapshot exposed as a dep, and its first handle changes that selection on commit. Starting another edit of the same action commits the first handle inside the dispatcher. The admission callback checks fresh deps after that commit, but the second handle starts and receives updates with the old bag, so it can edit the previous selection.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts, packages/routing/src/interactions/dispatcher/dispatcherApi.ts
- size: function
- cause: deps captured before committing prior handle
- confidence: sure

## A prior UI edit can commit and remove the action that the next edit still starts
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:282 (registry.begin)
- scenario: A settings action's first handle commits and mutes or unregisters its action, for example when committing closes the editing mode that owns it. A second begin made while the first is open reaches commitPrior, then admission and start both use the already-resolved descriptor. The vanished action can still start and leave a second handle in flight.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts
- size: function
- cause: admission captures descriptor across a side-effecting commit
- confidence: sure

## A hold runs a replacement with the original action's dependency bag
- where: packages/routing/src/interactions/actions/holdPreview.ts:75 (holding)
- scenario: Press a Pathfinder hold, then install a replacement for its target while the key is down. A replacement can declare an additional dep or an eligibility rule. Releasing resolves the replacement but checks and invokes it with the press's deps. For a newly required dep, a dev bag throws on the read and production supplies undefined. The replacement needs its own deps from the held scope.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: live descriptor paired with captured dependency bag
- confidence: sure

## A held action checks eligibility against a stale dep even when its descriptor stays registered
- where: packages/routing/src/interactions/actions/holdPreview.ts:79 (holding)
- scenario: While a key is held, replace the ruleCtx source with one that now refuses the action, as a mode change can do. Release asks the rule again through the function captured on press. If that function still answers the old mode, the hold commits even though a fresh registry trigger would refuse it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: release uses the press-time rule source
- confidence: sure

## Two distinct rendered entries can share an item key
- where: packages/routing/src/interactions/actions/actionItems.ts:43 (actionItems)
- scenario: Register the action align with variant l and a separate action align:l, the supported collision exercised in packages/routing/src/menus/resolveMenu.test.ts. Expanding both for the same action group yields two rows with key align:l. A rendered list using the item key can reuse the wrong row during reconciliation. The entries need distinct identities even though a menu reference to the string is ambiguous.
- evidence: read
- severity: medium
- size: design
- cause: action and variant keys share an unescaped namespace
- confidence: sure

## An action can declare both forms of presentation despite their exclusion
- where: packages/routing/src/interactions/actions/action.ts:84 (ActionPresentation)
- scenario: Give a settings action one form and two variants while assembling the descriptor with defineAction. It typechecks despite the declared exclusion. actionItems creates two entries and resolveMenu renders each as a settings submenu, so the same form appears twice and each edit can carry different variant params.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/actions/defineAction.ts
- size: design
- cause: mutually exclusive presentation fields typed independently
- confidence: sure

## Shortcut lists drop distinct non-ASCII letter alternatives
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:47 (keySpecShortcuts)
- scenario: Give a key binding the alternatives ['n', 'ñ'] so that users can press either key. The event matcher takes either spelling, but the chip list drops ñ solely because it is non-ASCII and comes second, even for an unmodified shortcut.
- evidence: read
- severity: low
- size: function
- cause: non-ASCII alternatives assumed to be modifier spellings
- confidence: sure

## Held-action previews omit the view parameter supplied to the final run
- where: packages/routing/src/interactions/actions/holdPreview.ts:67 (holding)
- scenario: Bind a held action whose preview and immediate run use params.viewId to choose a camera. Press in a named view with no explicit binding params. The gate receives the view separately, but preview receives undefined params and uses its default view. Release injects the press's view into params and runs in the named view.
- evidence: read
- severity: medium
- size: function
- cause: view params assembled only at release
- confidence: sure

## Shortcut chips omit an additional physical key that the binding accepts
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:45 (keySpecShortcuts)
- scenario: Use the held spec with key F13 and code ShiftLeft from packages/gestures/src/ui/match.test.ts. The matcher accepts the physical left Shift in addition to F13, but the shortcut projection lists only F13. Users inspecting the binding cannot discover the other key from its chips.
- evidence: read
- severity: low
- size: function
- cause: projection ignores physical-code alternatives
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

<!-- done: 9 findings, files read: 22 -->
