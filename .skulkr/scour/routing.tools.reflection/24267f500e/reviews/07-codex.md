## Key aliases evade conflict detection
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:66 (argKeysOf)
- scenario: Two equally ranked Escape bindings spell their keys Esc and Escape → dispatch matches both on Escape, but reflection puts them in separate buckets. Space versus a literal space and Asterisk versus a literal asterisk have the same problem.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictKeys.ts
- size: line
- cause: missing event-key alias normalization
- confidence: sure

## Disjoint carry MIME filters are reported as tied
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:68 (argKeysOf)
- scenario: Two otherwise identical carry routes take image/png and text/plain respectively → the checker reports a tie, although a carry event supplies just one MIME type and can satisfy only one filter. Drop and paste can supply several items, which makes their overlap rule different.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictKeys.ts, packages/routing/src/tools/routing/reflection/conflictTies.ts, packages/routing/src/tools/routing/reflection/shadows.ts
- size: function
- cause: single-item carries use the multi-item ingest rule
- confidence: sure

## Hotkey affordance bindings fail to report shadows over body bindings
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:179 (targetsMeet)
- scenario: A hotkey action binds a click on affordance:handle:se and an unscoped active-tool binding clicks selected-body. When the handle hit also classifies as a selected body, both match and the hotkey action wins → no shadow is reported. The same omission occurs with a body-kind target under the handle.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictKeys.ts
- size: function
- cause: same-tier specificity assumption in a cross-tier overlap check
- confidence: sure

## The route inspector drops shortcuts authored with supported key aliases
- where: packages/routing/src/tools/routing/reflection/registry.ts:139 (readsBack)
- scenario: Call routesForSpec on a key binding authored as Space, Esc or Asterisk → the matcher accepts the alias, but routeToSpec expands it and the inspector compares the expanded key to the original spelling. The valid route disappears.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/registry.ts
- size: line
- cause: round-trip comparison uses source spelling instead of event-key identity
- confidence: sure

## Reflected wildcard drag routes read back as primary-only
- where: packages/routing/src/tools/routing/reflection/registry.ts:134 (routesForSpec)
- scenario: Reflect a drag with button '*' as in the grammar's drag(*) example → routesForSpec emits a route and accepts it after checking only target and key. routeToSpec drops the '*' arg before its drag branch, so the reflected route runs only for a primary press and loses middle and secondary presses.
- evidence: read
- severity: medium
- fix: packages/gestures/src/grammar/routeToSpec.ts
- size: line
- cause: explicit drag wildcard decoded as an omitted button
- confidence: sure

## Scoped conflicts give action default bindings an engagement channel they lack
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:128 (scopeGroups)
- scenario: Register two actions with the same key and a default binding with phase 'initial' on each → the audit reports a tie when their synthetic owner ids are idle. The runtime walk submits both action defaults with ownerId null, so neither own-channel atom can match. The synthetic owner also permits spurious shadows for hotkey action defaults.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflicts.ts, packages/routing/src/tools/routing/reflection/conflictKeys.ts, packages/routing/src/tools/routing/reflection/registry.ts
- size: design
- cause: display owner reused as runtime phase channel
- confidence: sure

## Unbinding an offhand shortcut leaves its held-tier conflicts in the report
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:202 (findScopedConflicts)
- scenario: Give two tools stackable offhand keys and identical drag bindings, then unbind one tool's tool.offhand override. The checker still places both in the held pass and reports a collision, although the unbound tool cannot enter that pass through its declared shortcut.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflicts.ts
- size: function
- cause: held participation ignores the unbind override
- confidence: sure

## A held-tier tie hides an active-tier shadow on a different press
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:213 (findScopedConflicts)
- scenario: A Shift-held tool binds a drag with Shift optional. A hotkey action binds the same drag with no modifiers. This pair does not tie held, but changing the action to Shift optional makes them tie on Shift while the tool is held. With the tool active, the action also shadows its bare drag. The reported held tie suppresses the active shadow even though the bare drag could never enter the held tie.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/conflicts.ts, packages/routing/src/tools/routing/reflection/shadows.ts
- size: design
- cause: deduplication by binding pair across distinct reachable presses
- confidence: sure

## An explicit catch-all ingest filter misses ties with an omitted filter
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:68 (argKeysOf)
- scenario: Two equally ranked paste bindings use omitted types and types ['*/*']. Both match an ordinary pasted image and have the same specificity, but the explicit filter gets the empty-string bucket while the omitted filter falls through to the registry's '*' argument. The checker also misses a hotkey-tier shadow across that pair.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictKeys.ts
- size: line
- cause: MIME bucketing checks property presence instead of gesture kind
- confidence: sure

## A conflict on a physical key can name an unrelated key in its report
- where: packages/routing/src/tools/routing/reflection/conflictTies.ts:182 (addConflict)
- scenario: A binding with key 'x' and code 'BracketRight' conflicts with a binding for ']' on the bare BracketRight press. The bucket uses ']', but the report falls back to the first binding's authored 'x'. Pressing X does not reproduce the reported conflict.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/conflictTies.ts
- size: function
- cause: conflict display falls back to the authored arg instead of the overlap
- confidence: sure

## A shortcut can be attributed to two variants even though the keymap picks one
- where: packages/routing/src/tools/describeShortcuts.ts:112 (rowsOf)
- scenario: An action has a general variant with params { axis: 'x' } followed by a specific variant with { axis: 'x', direction: 'left' }, and a binding supplies both fields. The shortcut sheet puts the same key under both labels, while the keymap uses boundVariant and displays only the first matching label.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/describeShortcuts.ts
- size: function
- cause: independent subset matching for each row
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

<!-- done: 11 findings, files read: 14 -->
