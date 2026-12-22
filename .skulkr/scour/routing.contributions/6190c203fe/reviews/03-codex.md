## Two held modifier tools can block each other's ordinary drag bindings
- where: packages/routing/src/contributions/assemble.ts:27 (scopeBindings)
- scenario: Give two tools ordinary unmodified drag bindings and offhand triggers Alt and Shift. Hold Alt, then Shift, before starting a drag. The offhand action accepts both modifier holds, but assembly relaxes only Shift on the newest tool and only Alt on the older one. Neither drag matches an event carrying both flags. The newest held tool should win the tie.
- evidence: read
- severity: medium
- size: design
- cause: modifier relaxation is local to each entry despite simultaneous holds
- confidence: sure

## Alternate modifier triggers engage the tool but leave its drag unreachable
- where: packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)
- scenario: Rebind the hand tool with a keyHeld override whose key array is ['Alt', 'Shift']. Either key engages the tool, but holding either and dragging fails to match its ordinary drag because the override's array disables modifier relaxation. Each alternative should work like the same key configured by itself.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts
- size: design
- cause: engagement records only the tool id and the lookup accepts only singleton key lists
- confidence: sure

## Editing an older caller's hold list promotes it over a later caller
- where: packages/routing/src/contributions/useOffhandAction.ts:73 (useOffhandAction)
- scenario: Mount caller A with Space for hand, then caller B with Space for loupe under the same actions provider. B wins Space. Add an unrelated letter hold to A's entries while both callers stay mounted. A's effect removes and appends its entire spec list, so Space now selects hand even though B is still the newest caller and neither Space declaration changed.
- evidence: read
- severity: medium
- size: function
- cause: precedence follows the most recent effect registration instead of caller lifetime
- confidence: sure

## A shared tool id can engage on a modifier that its bindings still forbid
- where: packages/routing/src/contributions/useOffhandAction.ts:28 (mergedSpecs)
- scenario: Two callers sharing the registry declare the same hand tool, one with Space and one with Shift. The hook registers both keys with the same tool id and binding id. A dispatcher whose hand entry declares Space can now engage it with Shift, but scopeBindings infers Space from that entry and its unmodified drag rejects the Shift flag.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts
- size: design
- cause: distinct triggers are merged by id and key while engagement loses the key
- confidence: sure

## Keymap eligibility silently disables the same entry's other eligibility flags
- where: packages/routing/src/contributions/eligibility.ts:43 (liveScope)
- scenario: Declare a keymap contribution with always: true for its ambient binding, or focus: true for palette selection. While the keymap is closed, the entry returns null even when ambient or explicitly selected. Eligibility is documented as a set of concurrent roles and the types permit these flags together. If keymaps must be exclusive, the type should reject the combination.
- evidence: read
- severity: low
- fix: packages/routing/src/contributions/types.ts
- size: design
- cause: exclusive early return behind a composable eligibility type
- confidence: sure

## A scalar zero overlay disappears while the same overlay in an array is returned
- where: packages/routing/src/contributions/useContributions.ts:129 (useContributions)
- scenario: A host uses the generic Contribution<number> API for numeric layer handles starting at zero. An always-live entry with overlay: 0 disappears, while overlay: [0] returns the layer. Both documented overlay forms should return the handle.
- evidence: read
- severity: low
- size: line
- cause: truthiness check treats a defined generic overlay as absent
- confidence: sure

## Files read

packages/routing/src/contributions/assemble.ts
packages/routing/src/contributions/conflictSig.ts
packages/routing/src/contributions/eligibility.ts
packages/routing/src/contributions/heldModifier.ts
packages/routing/src/contributions/index.ts
packages/routing/src/contributions/merge.ts
packages/routing/src/contributions/modeShortcuts.ts
packages/routing/src/contributions/types.ts
packages/routing/src/contributions/useContributions.ts
packages/routing/src/contributions/useOffhandAction.ts

<!-- done: 6 findings, files read: 10 -->
