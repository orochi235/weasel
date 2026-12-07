## A hold still commits an action that was muted, replaced, or unregistered while the key was down
- where: packages/routing/src/interactions/actions/holdPreview.ts:72 (holding)
- scenario: Press a hold-to-preview shortcut, mute or replace the target action through the registry, then release the key. The old action still runs because the handle closes over its original invoker and rechecks only the original descriptor's gates. A muted or removed target should not commit, and a replacement should not cause the displaced descriptor to run.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: release uses the descriptor captured at press
- confidence: sure

## A hold can commit after its routed view's eligibility changes
- where: packages/routing/src/interactions/actions/holdPreview.ts:71 (holding)
- scenario: Two views supply different rule contexts. The root allows a command, and a secondary view initially allows it too. Start its hold preview over the secondary view, then switch that view to a mode that denies the command and release. Dispatch admission read the routed view's rule context, but the release reads the registry's rule context captured in deps, so it can still commit the denied command.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: design
- cause: release evaluates a different rule-context source than admission
- confidence: likely

## Structurally equal nested variant params hide their shortcut
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:99 (paramsMatch)
- scenario: Define a variant with `{ stroke: { width: 2 } }` and separately declare a key binding that passes the same values. The binding runs the variant, but the row has no shortcut chip because the two `stroke` objects have different identities. Tunings can also rebuild a nested object that originally shared identity.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: shallow reference comparison of param groups
- confidence: sure

## Canonically equivalent labels can produce a redundant action prefix
- where: packages/routing/src/interactions/actions/actionItems.ts:68 (actionItemTitle)
- scenario: Give an action the label `Café` and its variant the label `Cafe\u0301 décaféiné`. The variant already includes the action name, but tokenization drops the combining accent and adds `Café: ` to the displayed title.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: tokenization without Unicode normalization
- confidence: sure

## A union action id can be bound with another action's required params
- where: packages/routing/src/interactions/actions/binding.ts:36 (bindAction)
- scenario: A caller chooses between registered ids `stamp` and `ruler` at runtime. Their schema entries require `{ size: number }` and `{ length: number }`, respectively. Passing the union id and `{ size: 12 }` typechecks because `InvokeParams` distributes over the union independently of the id. If the id resolves to `ruler`, the binding dispatches it without `length`.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/actionIds.ts, packages/routing/src/interactions/actions/ActionsProvider.tsx, packages/routing/src/interactions/actions/registry.ts
- size: design
- cause: separate unions for ids and params lose their correlation
- confidence: sure

## The public hotkey stack can get out of sync with its release tokens
- where: packages/routing/src/interactions/actions/activeToolContext.tsx:94 (ToolNode.snapshot)
- scenario: Push Hand, then push Zoom, and call `hotkeyStack.reverse()` on the exposed, mutable array. This reverses the live entries without reversing their private tokens. Releasing Hand then removes Zoom, and Hand stays active after its key is up. Sorting the stack for a display has the same problem when it reorders entries.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: mutable snapshot aliases one of two parallel state arrays
- confidence: sure

## A ranked wrapper drops prototype methods of a custom dependency registry
- where: packages/routing/src/interactions/actions/depNode.ts:115 (rankedDepRegistry)
- scenario: Pass a class instance implementing `DepRegistry` with ordinary `register` and `get` methods to the exported `rankedDepRegistry`. The wrapper delegates writes, but spreading the instance omits the prototype's `get`. The first dependency read through the wrapper throws instead of returning the underlying source's value.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: object spread does not forward inherited methods
- confidence: sure

## Distinct actions can generate the same palette item key
- where: packages/routing/src/interactions/actions/actionItems.ts:41 (actionItems)
- scenario: Register an action `export` with variant key `pdf` and a separate action with id `export:pdf`. Both produce item key `export:pdf`. The command palette records enabled state by that key, so one action's state overwrites the other's and both rows also have the same React key.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CommandPalette/usePaletteItems.ts, packages/ui/src/components/Prefs/registeredActions.ts
- size: design
- cause: variant and action identifiers share an unescaped key space
- confidence: sure

## Case-insensitive equivalents display duplicate shortcut chips
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:79 (bindingShortcuts)
- scenario: Give an action a lowercase `key: 'z'` binding and an uppercase `key: 'Z'` binding with the same modifiers, as can happen when a host adds a tuning using the other spelling. The matcher treats them as the same key and the chip formatter renders both as Z, but the shortcut list displays both because the deduplication token preserves case.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: shortcut deduplication uses a case-sensitive key
- confidence: sure

## The undeclared dependency diagnostic tells callers to register the name's individual characters
- where: packages/routing/src/interactions/actions/buildDeps.ts:39 (createActionDeps)
- scenario: Read `deps.selection` without declaring it and follow the dev error's advice to add `requires: [...'selection']`. This supplies character names and leaves `selection` undeclared, or fails typechecking in a typed consumer. The diagnostic should show a list containing the full dependency name.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: dependency name rendered as a spread string
- confidence: sure

## A self-referential hold overflows action resolution
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:96 (ActionsNode.live)
- scenario: Build `holdPreview(base)` for action id `merge` and install it under the original id using `{ ...holdPreview(base), id: 'merge' }`. The spread retains the hold target. Registration succeeds, but listing or triggering `merge` invokes `resolve('merge')` recursively until it throws. A malformed hold should fail validation or resolve as unavailable.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: recursive hold lookup without a cycle check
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

<!-- done: 11 findings, files read: 21 -->
