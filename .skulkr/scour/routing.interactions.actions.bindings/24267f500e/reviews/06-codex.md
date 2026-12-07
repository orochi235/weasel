## Palette variant titles drop action names in languages with combining marks
- where: packages/routing/src/interactions/actions/actionItems.ts:68 (actionItemTitle)
- scenario: A Hindi action labeled `फ़ाइल` with variant `फ़ाइलें` is treated as a whole-word match because the tokenizer discards the variant's final vowel sign and nasalization mark. The palette omits the action name despite the documented whole-word rule.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tokenization excludes combining marks
- confidence: sure

## Variant shortcut matching drops bindings that pass equivalent object-valued params
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:99 (paramsMatch)
- scenario: A settings action's variant passes `{ stroke: { width: 2 } }` and its keyboard binding supplies the same value in a separate literal or thunk. Clicking the variant and pressing the key pass equivalent params, but the shortcut is missing from the variant row because the nested objects have different identities.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reference equality for structured params
- confidence: sure

## Mutating the exposed hotkey stack breaks ownership of subsequent holds
- where: packages/routing/src/interactions/actions/activeToolContext.tsx:94 (ToolNode.snapshot)
- scenario: A consumer clears temporary tools with the public mutable array's `hotkeyStack.splice(0)` after a hand hold, then pushes a magnifier hold through `pushHotkey`. The stack was cleared without its parallel tokens, so releasing the magnifier looks up index one and leaves the magnifier at index zero, active after keyup.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutable snapshot aliases one of two parallel arrays
- confidence: sure

## Imperative point actions lose the view supplied with the point
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:300 (ActionsNode.registry.trigger)
- scenario: A custom menu triggers an action with `{ world: { x: 4, y: 6 }, viewId: 'detail' }`. An `enabled` predicate that accepts the point in the detail view gets the point but receives undefined for the view and refuses the trigger, while dispatching the same action in that view passes. The registry's preview and begin paths also forward the point without its view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: imperative checks extract only world from invocation params
- confidence: sure

## Held preview rechecks eligibility against the wrong view
- where: packages/routing/src/interactions/actions/holdPreview.ts:71 (holding)
- scenario: Bind a hold to a key and let the source action's rule accept only `ctx.viewId === 'detail'`. Press in a routed detail view. The dispatcher's per-view rule context passes and the preview starts, but release asks the registry's surface rule context without the routed view id and the commit is skipped. A rule based on other per-view facts can also admit a release the routed view would reject.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/actions/invoker.ts
- size: design
- cause: release uses surface dep instead of routed rule context
- confidence: sure

## Muting an action during a hold still lets the held action commit
- where: packages/routing/src/interactions/actions/holdPreview.ts:72 (holding)
- scenario: Press a preview hold, then mute its source action through the registry before keyup. The hold disappears from action lookup, but the in-flight handle retains the old invoker and runs it on release. The same capture can run an old implementation after the action is replaced. The release should respect the source action currently allowed in the scope.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: release closes over the resolved action at press time
- confidence: likely

## Distinct actions can produce identical variant entry keys
- where: packages/routing/src/interactions/actions/actionItems.ts:41 (actionItems)
- scenario: Register ordinary action `export:png` and action `export` with variant key `png`. Both descriptor ids pass registration and both entries are keyed `export:png`. A surface cannot address the two rows independently for keyed rendering or per-entry overrides.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unescaped entry key separator
- confidence: sure

## Dev predicate warnings retain dynamic action ids after teardown
- where: packages/routing/src/interactions/actions/actionEnabled.ts:19 (warnThrew, checkEnabled)
- scenario: In a long-running development session, repeatedly mount document-scoped actions with fresh ids and read their settings or availability while a required source is absent. Every throwing id stays in the module's warning sets even after its action is released. Slow availability reads have the same unbounded retention.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level warning sets
- confidence: sure

## bindAction accepts params for the wrong branch of a union id
- where: packages/routing/src/interactions/actions/binding.ts:32 (bindAction)
- scenario: A helper holds an id typed `'stamp' | 'rotate'`, where their schema entries require `size` and `angle` respectively. It can call `bindAction(spec, id, { params: { size: 2 } })` because the params type distributes independently of the id; when id is rotate the returned binding invokes it with no angle despite the binding API's whole-entry typing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: separate arguments lose correlation between id and params
- confidence: sure

## Ranking a class-based dep registry drops its read API
- where: packages/routing/src/interactions/actions/depNode.ts:115 (rankedDepRegistry)
- scenario: Pass a custom `DepRegistry` implemented by a class with prototype methods `get` and `register` to the exported rank wrapper. Registration delegates to the original instance, but the ranked registry's `get` is undefined because the object spread copies only own enumerable properties. Dispatch throws when resolving any required dep.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: object spread drops prototype methods
- confidence: sure

## Starting a second UI handle checks availability before the first commits
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:324 (ActionsNode.registry.begin)
- scenario: Begin an ongoing action that consumes the only selected item on commit and requires a selection in `enabled`. Begin the same action again while the first handle is active. The second begin passes its gate while the item is selected, then the dispatcher auto-commits the first and starts the second after the selection has been consumed. The second start should be refused against the post-commit state.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts
- size: design
- cause: availability gate precedes auto-commit
- confidence: sure

## Held keys arriving with the pointer bypass the text-field option
- where: packages/routing/src/interactions/actions/bindingOpts.ts:59 (BindingOptions.inFields)
- scenario: Focus a text input and press F8 with the pointer outside a canvas. An F8 held binding on the canvas has `over: true` and omits `inFields`. The keydown correctly leaves it alone, but moving the pointer onto the canvas before releasing F8 starts the binding. The documented field restriction should also hold for a held binding whose press is synthesized on pointer entry.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/overKeys.ts
- size: function
- cause: synthesized key reach loses text-field state
- confidence: sure

## Files read

packages/routing/src/interactions/actions/ActionsProvider.tsx
packages/routing/src/interactions/actions/action.ts
packages/routing/src/interactions/actions/actionEnabled.ts
packages/routing/src/interactions/actions/actionIcon.typetest.ts
packages/routing/src/interactions/actions/actionIds.ts
packages/routing/src/interactions/actions/actionItems.ts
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
<!-- done: 12 findings, files read: 21 -->
