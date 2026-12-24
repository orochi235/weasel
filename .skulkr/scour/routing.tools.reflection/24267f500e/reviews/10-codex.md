## Equivalent key aliases can hide a route conflict
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:66 (argKeysOf)
- scenario: Two equal-ranked ambient key bindings use `Esc` and `Escape`. The matcher normalizes both to Escape, so either takes the same press. Reflection lowercases the authored strings into different buckets and misses the tie and any shadow between them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: key aliases are bucketed before normalization
- confidence: sure

## Disjoint carry MIME filters are reported as competing
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:66 (argKeysOf)
- scenario: Two ambient carry bindings with equal rank accept `image/png` and `text/plain` respectively. Each carry event has one MIME type, so no event can match both. Reflection puts both in the same bucket using the multi-item drop and paste assumption.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictTies.ts, packages/routing/src/tools/routing/reflection/shadows.ts
- size: function
- cause: single-item and multi-item ingest share an overlap rule
- confidence: sure

## A physical digit binding can report a tie on an impossible Shift press
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:66 (argKeysOf)
- scenario: A Shift-required key binding names `!` and `code: 'Digit1'`, and another Shift-required binding names only `1`. Reflection puts both in the `1` bucket. On US and other layouts where Shift+Digit1 types punctuation there is no such tie, and chord matching explicitly avoids the punctuation-to-digit fallback when Shift is held. The raw code-to-digit expansion bypasses the Shift-aware expansion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: digit codes contribute an unconditional character
- confidence: sure

## Overlapping bindings can be reported as one conflict even when no view admits them all
- where: packages/routing/src/tools/routing/reflection/conflictTies.ts:110 (findConflictsKeyed)
- scenario: Three equal-ranked ambient bindings use the same key with views [a,b], [b,c], and [a,c]. Each pair competes in a different view. Reflection emits one three-owner conflict, whose owners can never all compete in the same dispatch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pairwise overlaps substitute for a shared input
- confidence: sure

## Unbinding an offhand trigger can leave a reported held-tool conflict
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:202 (findScopedConflicts)
- scenario: Two registry tools have offhand triggers and matching bindings. Unbind one tool's `tool.offhand.<id>` using a null override. The offhand action no longer holds that tool, so the tools cannot compete in the held tier through those triggers. Reflection continues to put both tools in the held tier, treating the unbound trigger like a non-modifier hold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: held-tier membership uses the authored trigger
- confidence: sure

## Hotkey actions on affordances can hide lower-tier body bindings without a warning
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:170 (targetsMeet)
- scenario: A hotkey-tier action binds a click on `affordance:handle:se`, and an active tool binds the same click on `selected-body`. A resize handle overlapping its selected body can supply both classifications on one input. The action takes the click first, but the shadow pass assumes an affordance and a body target never meet.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target equality and match overlap are conflated
- confidence: sure

## Route reflection drops supported key aliases
- where: packages/routing/src/tools/routing/reflection/registry.ts:139 (readsBack)
- scenario: A binding specifies `key: 'Esc'` or `key: 'Space'`. Both are documented matcher aliases and the generated route correctly parses as Escape or space. The read-back check compares the decoded key against the authored spelling and deletes the route from inspector output.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: read-back compares key spellings instead of canonical keys
- confidence: sure

## Inspector routes lose physical keyboard matching
- where: packages/routing/src/tools/routing/reflection/registry.ts:116 (routesForSpec)
- scenario: The built-in tool option growth binding uses `key: ']'` with `code: 'BracketRight'`. On a layout where that physical key types a different character, the binding still fires by code. The devtools route only shows a character binding and round-trips without the physical code, silently narrowing the binding it describes.
- evidence: read
- severity: medium
- fix: packages/gestures/src/grammar/keyRouteGrammar.ts
- size: design
- cause: route projection omits physical key alternatives
- confidence: sure

## Held shortcut rows overlook the tool chosen by action tuning
- where: packages/routing/src/tools/describeShortcuts.ts:123 (heldTools)
- scenario: Tune `tool.offhand` with `params: { toolId: 'hand' }` and provide a held binding with no binding params. Invocation uses the tuned tool id, but the sheet discovers candidate tool ids from raw binding params and lists no row for the working shortcut. Even a binding with an original tool id can lose its row if a tuning supplies another id.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: target discovery skips effective action params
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
