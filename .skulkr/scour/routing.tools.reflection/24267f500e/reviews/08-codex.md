## Route strings omit bindings authored with supported key aliases
- where: packages/routing/src/tools/routing/reflection/registry.ts:139 (readsBack)
- scenario: A tool binds `key: 'Esc'` or `key: 'Space'`, both accepted by the runtime matcher. Parsing the formatted route returns `Escape` or a literal space. The exact string comparison drops the route even though it matches the same keystroke.
- evidence: read
- severity: medium
- size: line
- cause: comparison before key alias normalization
- confidence: sure

## Key aliases bypass conflict detection
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:66 (argKeysOf)
- scenario: Two actions in one scope bind unmodified `Esc` and `Escape`. Both take the same press at equal rank, but their keys enter different buckets and no conflict is reported.
- evidence: read
- severity: medium
- size: function
- cause: bucket ignores eventKeyName aliases
- confidence: sure

## Omitted MIME filters miss conflicts with explicit catch-alls
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:68 (argKeysOf)
- scenario: Two otherwise identical drop bindings use an omitted `types` field and `types: ['*']`, respectively. They accept the same ordinary file drop and have the same rank, but enter different buckets because only the explicit filter is assigned the empty ingest key.
- evidence: read
- severity: medium
- size: line
- cause: optional property presence used as gesture discriminator
- confidence: sure

## Physical Space and logical Space bindings can tie without a warning
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:66 (argKeysOf)
- scenario: A tool binds `{ kind: 'key', key: 'Enter', code: 'Space' }` for a command that accepts either input, and another action in the same scope binds the literal space key. A normal Space press matches both at equal rank. Reflection produces no shared key because it never maps the physical Space code to a typed space.
- evidence: read
- severity: medium
- size: function
- cause: physical key aliases limited to letters, digits and US punctuation
- confidence: sure

## A hotkey action on chrome can shadow a body binding without a warning
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:170 (targetsMeet)
- scenario: A hotkey-tier action binds a click on `affordance:handle:ne` and the active tool binds a click on `selected-body`. On a shared affordance over the selected body, both target checks succeed and the hotkey tier wins. Reflection rejects the target pair using a specificity rationale that applies only within a tier.
- evidence: read
- severity: medium
- size: function
- cause: same-tier specificity assumption in cross-tier target overlap
- confidence: sure

## A claimed-only contribution can generate unreachable shortcut conflicts
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:84 (claimsMeet)
- scenario: An ambient contribution with only `claimed: true` and an ambient action both bind Enter. Reflection reports a tie. The key event carries no affordance owner, so the dispatcher never makes the claimed entry live for Enter.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictTies.ts, packages/routing/src/tools/routing/reflection/shadows.ts
- size: design
- cause: claim reachability checked per owner without input kind
- confidence: sure

## Keymap Escape bindings are reported as competing even when Escape closes the keymap
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:192 (findScopedConflicts)
- scenario: An installed keymap declares two plain Escape key bindings. The self-conflict pass reports that their declaration order picks the winner. The keymap router intercepts plain Escape before the keymap-only pass, either canceling an outside gesture or closing the keymap.
- evidence: read
- severity: low
- size: function
- cause: keymap self-check ignores reserved input
- confidence: sure

## Held-tool shortcut rows omit tool IDs supplied by action tuning
- where: packages/routing/src/tools/describeShortcuts.ts:127 (heldTools)
- scenario: A host tunes `tool.offhand` with params naming its hand tool and adds a Space keyHeld binding with no binding-level params. The tuned invoker engages the hand tool, and shortcut filtering itself reads the tuned params. The held sheet has no row for Space because the initial enumeration of tool IDs reads only binding-level params.
- evidence: read
- severity: low
- size: line
- cause: raw params used to enumerate tuned targets
- confidence: sure

## Conflict warnings can name a key neither action competes for
- where: packages/routing/src/tools/routing/reflection/conflictTies.ts:182 (addConflict)
- scenario: Two bindings in one scope specify different logical keys, Enter and Backspace, but both specify physical `code: 'KeyK'`. The detector finds the conflict on the physical K key. The formatted warning shows Enter if that binding was declared first, even though Enter only fires that binding.
- evidence: read
- severity: low
- size: line
- fix: packages/routing/src/tools/routing/reflection/conflicts.ts
- cause: conflict display falls back to the first binding's logical key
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
