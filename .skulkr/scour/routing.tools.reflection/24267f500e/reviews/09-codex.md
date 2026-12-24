## Shortcut aliases hide conflicts on the same key
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:66 (argKeysOf)
- scenario: Two actions bind Escape in one scope, one using the supported alias `Esc` and one using `Escape`. Both match the same browser event through `matchKey`, but reflection buckets their spellings separately and misses the tie.
- evidence: read
- severity: medium
- size: function
- cause: key buckets skip event-key alias normalization
- confidence: sure

## A digit-row chord can match two character bindings without either declaring a code
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:66 (argKeysOf)
- scenario: Two same-scope commands bind Ctrl plus `&` and Ctrl plus `1`, without physical codes. On French AZERTY, an unshifted Ctrl press on `Digit1` reports `&` and also matches `1` through `chordKey`. Reflection puts the two character bindings in disjoint buckets.
- evidence: read
- severity: medium
- size: function
- cause: buckets do not join the typed punctuation and fallback digit of one chord
- confidence: sure

## Hotkey shadows miss affordances over matching bodies
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:170 (targetsMeet)
- scenario: A hotkey-tier drag action targets `affordance:handle:se` and an active tool binds the same drag on `selected-body`. A handle at the corner of a selected body can supply both classifications on one press. The hotkey action wins by tier, but reflection rules out any affordance/body intersection based on specificity.
- evidence: read
- severity: medium
- size: function
- cause: cross-tier overlap check assumes same-tier target ordering
- confidence: sure

## Route strings disappear for supported key aliases
- where: packages/routing/src/tools/routing/reflection/registry.ts:139 (readsBack)
- scenario: A tool binds `{ kind: 'key', key: 'Esc' }`. The binding dispatches on Escape, and the grammar reads its route back as `key: 'Escape'`. The route is rejected because the literal strings differ, leaving dispatch records without a route for a representable binding.
- evidence: read
- severity: low
- size: line
- cause: round-trip comparison uses authored spelling
- confidence: sure

## Unbinding an offhand trigger leaves its conflicts in the report
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:202 (findScopedConflicts)
- scenario: Two tools have distinct offhand triggers and the same drag binding. Override one tool's `tool.offhand.<id>` binding with `unbound()`. Its authored declaration still puts it in the held pass, and `heldModifierFor` returns null just as it would for a reachable non-modifier key. Reflection still reports a same-tier conflict between tools that can no longer both be held through those bindings.
- evidence: read
- severity: medium
- size: function
- cause: held reachability comes from the authored declaration despite an unbound override
- confidence: sure

## A modifier role moved on a held tool can escape conflict detection
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:103 (scopeGroups)
- scenario: A Shift-held tool binds a drag without specifying modifiers. Its action declares a Shift role that the binding moves to Alt. Dispatch makes Shift optional for the hold first, so the role expander sees Shift admitted and allows Alt too. A hotkey-tier action with Shift and Alt both optional ties on Shift+Alt drag. Reflection misses the tie because it expands roles before the hold admits Shift.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictTies.ts
- size: function
- cause: role and held-modifier transforms run in reverse dispatch order
- confidence: sure

## Three pairwise view overlaps are reported as one three-way tie
- where: packages/routing/src/tools/routing/reflection/conflictTies.ts:104 (findConflictsKeyed)
- scenario: Three equal ambient bindings on one key name views `[main, detail]`, `[detail, preview]`, and `[preview, main]`. Each view has a different two-way conflict. Pairwise overlap forms a clique and reflection reports a single conflict naming all three, although no view routes to all three.
- evidence: read
- severity: medium
- size: design
- cause: pairwise compatibility stands in for a shared view
- confidence: sure

## Modifier-key shadows miss the key's own modifier flag
- where: packages/routing/src/tools/routing/reflection/shadows.ts:45 (pressesOf)
- scenario: A hotkey-tier `keyHeld` action names Shift with no explicit modifiers, and an active tool names Shift with `mods.shift: true`. An ordinary Shift keydown reports Shift down and reaches both through `modsForKey`; the hotkey-tier action goes first. Reflection treats the hotkey binding as forbidding Shift and misses the shadow.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/conflictKeys.ts
- size: function
- cause: modifier-state enumeration ignores the pressed key's own modifier
- confidence: sure

## Held shortcut rows omit tools selected through tuned action params
- where: packages/routing/src/tools/describeShortcuts.ts:127 (heldTools)
- scenario: A tuning adds an offhand key binding and supplies `params.toolId` on the tuning, with no per-binding params. The tuned invoker receives the tool id and holds that tool. The shortcut sheet never discovers the id because it inspects only the binding's params before asking `bindingShortcuts` for its keys.
- evidence: read
- severity: low
- size: line
- cause: tool discovery skips effective action params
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

<!-- done: 9 findings, files read: 14 -->
