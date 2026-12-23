## Key aliases hide collisions between bindings for the same key
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:66 (argKeysOf)
- scenario: Two actions bind key presses spelled `Escape` and `Esc` in the same scope. Dispatch normalizes both spellings with eventKeyName and ranks them equally, but reflection puts them in separate buckets and reports no tie. The same mismatch affects cross-tier shadows.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictTies.ts
- size: function
- cause: key collision buckets lowercase names without applying the matcher's alias normalization
- confidence: sure

## Physical Enter bindings do not collide with Enter key bindings
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:66 (argKeysOf)
- scenario: Two bindings with identical modifiers use `{kind: 'key', key: 'F13', code: 'Enter'}` and `{kind: 'key', key: 'Enter'}`. Pressing the main Enter key matches both at equal rank. The first binding only contributes F13 and code:Enter, because codeLetter and usLayoutCharsOf have no Enter entry, so the two never meet in reflection.
- evidence: read
- severity: medium
- size: function
- cause: code projection covers character keys only
- confidence: sure

## Reflection misses ties on a modifier key's own keydown
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:35 (modifierTieKeys)
- scenario: A Ctrl+Shift press landing on Shift matches both `key: 'Shift', mods: {ctrl: true}` and `key: 'Shift', mods: {shift: true, ctrl: 'optional'}` at equal specificity. Dispatch makes Shift optional in the first spec for the key's own event. Reflection keeps Shift forbidden and finds no shared modifier state.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictTies.ts, packages/routing/src/tools/routing/reflection/shadows.ts
- size: function
- cause: modifier expansion ignores modsForKey and the physical key generating the event
- confidence: sure

## Removing an offhand shortcut leaves the tool in the held-tool conflict pass
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:202 (findScopedConflicts)
- scenario: Two tools declare offhand triggers and the same drag binding. Unbind one tool's `tool.offhand.<id>` shortcut through a null override. The registry removes the binding, but reflection still puts that tool in the held tier based on its authored trigger. It can still warn about the pair even though the unbound tool can only take its turn in the active slot.
- evidence: read
- severity: medium
- size: function
- cause: held-tier membership ignores the offhand binding override
- confidence: sure

## A conflict can group three bindings that never share a view
- where: packages/routing/src/tools/routing/reflection/conflictTies.ts:100 (findConflictsKeyed)
- scenario: Three same-key ambient bindings have views [canvas, preview], [preview, outline], and [outline, canvas]. Each pair ties in its shared view, but the clique produces a single three-owner conflict describing one tuple with all three competing. Every routed view actually presents a different pair.
- evidence: read
- severity: low
- size: function
- cause: pairwise view intersection does not imply a common view for the clique
- confidence: sure

## A held ambient contribution is omitted from hotkey-tier conflict detection
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:202 (findScopedConflicts)
- scenario: Register an always-on contribution with an offhand Space trigger and a primary drag binding, alongside a registry tool held on a letter with the same drag binding to another action. useOffhandAction binds both entries and assembleEntries places both in the hotkey tier while held. The held pass includes only registry tools and therefore misses their tie.
- evidence: read
- severity: medium
- size: function
- cause: hotkey pass builds its held set only from the active-tool registry
- confidence: sure

## A hotkey action's body binding can shadow an affordance binding without a warning
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:169 (targetsMeet)
- scenario: Give a hotkey-tier action a drag on `unselected-body`, and the active tool a drag on `affordance:layer:handles`. A press with both facts, as represented in dispatcher.precedenceSteps.test.ts, matches both. Tier puts the hotkey action first, but targetsMeet rejects the overlap using the specificity ordering that only decides within a tier.
- evidence: read
- severity: medium
- size: function
- cause: shadow target overlap conflates distinct hit fields
- confidence: sure

## Context-free dispatch ties are suppressed by eligibility rules
- where: packages/routing/src/tools/routing/reflection/conflictTies.ts:89 (findConflictsKeyed)
- scenario: Use the two ambient actions from dispatcher.precedenceSteps.test.ts that bind A, one with a path-edit eligibility rule and one ungated. Without getRuleCtx, dispatch leaves both eligible and registration order wins. Reflection always treats gated and ungated bindings as differently ranked, so a host with no rule context cannot get the warning for that tie.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflicts.ts
- size: design
- cause: reflection assumes contextual precedence even when the dispatcher has no rule context
- confidence: sure

## The inspector drops valid shortcuts spelled with key aliases
- where: packages/routing/src/tools/routing/reflection/registry.ts:139 (readsBack)
- scenario: A key binding authored as `key: 'Space'` matches a spacebar press and formats as keyDown(Space). routeToSpec reads that back as the DOM key value, a literal space. Exact string comparison rejects the route and the dispatch inspector loses the route label for the binding that matched.
- evidence: read
- severity: low
- size: line
- cause: the round-trip check compares spelling instead of key semantics
- confidence: sure

## Offhand shortcut conflicts ignore capability restrictions on each target tool
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:128 (scopeGroups)
- scenario: Two tools share a Space offhand shortcut, with capability tags allowed in disjoint modes. useOffhandAction includes each tool's tags in the matching binding's params, and dispatch skips candidates rejected by offhandAllowed. The consolidated action has no action-wide eligibility rule, so reflection reports both bindings as competing even though each mode can engage at most one tool.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictTies.ts
- size: function
- cause: action-wide rules omit the per-binding offhand capability gate
- confidence: sure

## Files read
packages/routing/src/tools/defineTool.ts
packages/routing/src/tools/describeShortcuts.ts
packages/routing/src/tools/returnToModeDefault.ts
packages/routing/src/tools/routeTypes.ts
packages/routing/src/tools/routing/gestures.ts
packages/routing/src/tools/routing/index.ts
packages/routing/src/tools/routing/reflection/conflictKeys.ts
packages/routing/src/tools/routing/reflection/conflictTies.ts
packages/routing/src/tools/routing/reflection/conflicts.ts
packages/routing/src/tools/routing/reflection/index.ts
packages/routing/src/tools/routing/reflection/registry.ts
packages/routing/src/tools/routing/reflection/shadows.ts
packages/routing/src/tools/routing/routeGrammar.ts
packages/routing/src/tools/toolGaps.ts

<!-- done: 10 findings, files read: 14 -->
