## Offhand overrides with alternative modifier keys disable ordinary tool bindings
- where: packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)
- scenario: Remap Space-for-hand to a keyHeld override with key ['Shift', 'Alt'] so either key can engage it. Shift engages hand, but its plain drag binding still forbids Shift and cannot pan. The same happens with Alt. Each alternative should permit dragging with the modifier that engaged hand.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts
- size: design
- cause: modifier inference assumes a single key per hold binding
- confidence: sure

## Equivalent case-insensitive offhand triggers register duplicate bindings
- where: packages/routing/src/contributions/useOffhandAction.ts:28 (mergedSpecs)
- scenario: Two callers over one provider both declare a loupe hold, one spelling the key 'l' and the other 'L'. Matching treats them alike, but the consolidated action exposes two bindings with id tool.offhand.loupe, and rebinding that id duplicates the replacement as well. The shared declaration should appear once.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/actions/toolOffhand.ts
- size: function
- cause: raw key spelling used as deduplication identity
- confidence: sure

## Editing an unrelated hold changes which mounted caller wins a shared key
- where: packages/routing/src/contributions/useOffhandAction.ts:70 (useOffhandAction)
- scenario: Mount a caller with Space-for-hand and L-for-loupe, then a sibling with Space-for-pan. Space initially engages pan. Update the first caller to use K for loupe. Its effect removes and appends the whole caller, so Space now engages hand even though the newer caller and both Space declarations stayed in place.
- evidence: read
- severity: medium
- size: function
- cause: caller precedence tracks effect reinstalls
- confidence: sure

## Opening a keymap can loosen modifiers for a hold that never started
- where: packages/routing/src/contributions/assemble.ts:27 (scopeBindings)
- scenario: A keymap entry also declares offhand: 'shift', as the eligibility type permits. Open the map through its leader without engaging the entry via Shift. Its plain K binding also accepts Shift+K, because opening the map puts it at the hotkey tier and scopeBindings reads that tier as evidence that Shift is the hold.
- evidence: read
- severity: low
- size: line
- cause: keymap and held entry share one scope tier
- confidence: sure

## Machine shortcuts claim keys for lifecycle roles the machine ignores
- where: packages/routing/src/contributions/modeShortcuts.ts:82 (createModeShortcutsContribution)
- scenario: A custom strict mode configures exit.shortcut as Escape, using the same leaving-key field as a soft mode. The definition type accepts it. With the default tool already active, the generated action claims Escape and invokes exitMode(), which ignores strict modes. The shortcut configuration should be rejected or the unsupported role should leave the key available.
- evidence: read
- severity: medium
- fix: packages/modes/src/modeDefinition.ts
- size: design
- cause: shortcut roles are independent of mode kind in the declared type
- confidence: sure

## An omitted optional dep can become a non-callable source
- where: packages/routing/src/contributions/types.ts:76 (ContributionDeps)
- scenario: A host builds a contribution with deps: { hitAt: customHitTestSource } where the override is optional and currently undefined. The optional mapped property permits explicit undefined. SceneCanvas registers all own keys and the dep resolver invokes the registered value as a function, so the next action that reads hitAt throws instead of using the existing source.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useContributionRoles.ts, packages/routing/src/contributions/merge.ts
- size: function
- cause: optional dep sources are installed by key presence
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
