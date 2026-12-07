## Cyclic hold replacements overflow the action registry lookup
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:93 (ActionsNode.live)
- scenario: Register a hold for action A and replace A with a descriptor made by spreading a hold of that first hold and setting its id to A. Resolving either id recurses between A and A.hold until the stack overflows, including during list() calls for unrelated actions. Resolution should reject the cyclic hold chain and leave other actions usable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive hold resolution without cycle detection
- confidence: sure

## Variants with nested params lose their matching shortcut chips
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:97 (paramsMatch)
- scenario: Give a variant params { stroke: { width: 2 } } and give its key binding a separate object literal with the same values. The key invokes the variant's operation, but the variant's shortcut is omitted because matching compares the two stroke objects by identity. A tuning that merges stroke leaves can also break a previously matching reference.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shallow identity comparison of nested param values
- confidence: sure

## Mutating the public hotkey stack can strand a held tool
- where: packages/routing/src/interactions/actions/activeToolContext.tsx:94 (ToolNode.snapshot)
- scenario: Push Hand, then Zoom, then call reverse() on the exposed string[] stack before releasing Hand. The ids reverse but the private hold tokens do not, so releasing Hand removes Zoom and leaves Hand active. A public read should not permit mutation of the ownership bookkeeping.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutable public alias to one of two parallel arrays
- confidence: sure

## Imperative action gates drop the supplied view id
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:300 (ActionsNode.registry.trigger)
- scenario: An action whose enabled predicate allows a point only in view "detail" works when that point is routed by the dispatcher. Calling trigger with the same world point and viewId passes undefined for the view to enabled and refuses the action. The preview, begin and last-operation admission paths also omit that argument.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: imperative gates extract world but omit viewId
- confidence: sure

## A held action can still run after being muted or replaced
- where: packages/routing/src/interactions/actions/holdPreview.ts:66 (holding, onEnd)
- scenario: Press a held shortcut, then mute the held action while the key remains down. The registry stops returning that action and its hold, but release invokes the descriptor captured at press. Replacing the action or changing a registered dep source during the hold can likewise leave the release acting on stale behavior or state. The eligibility and enabled recheck should use the live action and deps of the originating scope.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: release closes over the press descriptor and dep snapshot
- confidence: sure

## Held-key commits drop the view that enabled the action
- where: packages/routing/src/interactions/actions/holdPreview.ts:72 (holding, onEnd)
- scenario: A held shortcut is enabled in the detail view, and the underlying immediate action reads params.viewId to act on that view. Both hold-time checks receive "detail", but release forwards binding params alone, so the action sees no view and can fall back to the primary view. A direct shortcut passes the routed view to the immediate invoker.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release forwards only binding params and drops routed facts
- confidence: sure

## bindAction accepts params valid for only one of several possible ids
- where: packages/routing/src/interactions/actions/binding.ts:36 (bindAction)
- scenario: With known ids stamp.circle requiring { radius: number } and stamp.rect requiring { width: number }, call bindAction(spec, condition ? 'stamp.circle' : 'stamp.rect', { params: { radius: 5 } }). The params satisfy the distributed union, and the return cast hides that the resulting rect binding can dispatch with width absent. The helper should require a correlated id/params pair or params valid for all possible ids.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/actions/actionIds.ts
- size: function
- cause: independent id and distributed params unions
- confidence: sure

## Scope activation publishes the new actions before switching deps and tools
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:235 (ActionsNode.activate)
- scenario: With two canvases under shared providers, subscribe to the outer actions registry and synchronously read its list and the outer dep registry in the callback. Activating the other canvas publishes its actions immediately, while the outer deps and active tool still point to the previous canvas. An actions-only subscriber caching that combined read misses the subsequent dep and tool activation.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/inputScope.tsx, packages/routing/src/interactions/actions/scopeNode.ts
- size: design
- cause: separate scope activations publish before all three paths move
- confidence: sure

## A standalone action and a variant can share an item key
- where: packages/routing/src/interactions/actions/actionItems.ts:41 (actionItems)
- scenario: Register an action "export" with variant "pdf" and a separate action "export:pdf". Both registrations are valid, and their expanded items both have key "export:pdf". Palette state keyed by item key can show the wrong enabled state, and a list rendering both gets duplicate React keys.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unescaped delimiter and shared key space for actions and variants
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

<!-- done: 9 findings, files read: 21 -->
