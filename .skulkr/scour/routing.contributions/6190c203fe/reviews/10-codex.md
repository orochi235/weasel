## Offhand drags use the configured trigger instead of the modifier held by the current input
- where: packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)
- scenario: Rebind Space-for-hand with a keyHeld override whose key is ['Alt', 'Shift'] → either key engages hand, but the ordinary primary drag still forbids the held modifier, so hand cannot pan. The same failure occurs if an Alt hold engages hand and the host rebinds it to Space before Alt comes up. In the opposite direction, a programmatic engageHotkey on an Alt-configured tool permits Alt on its ordinary drag despite there being no Alt trigger for that hold. The drag should use the modifier of the hold that actually engaged the tool.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts, packages/routing/src/interactions/actions/activeToolContext.tsx
- size: design
- cause: hotkey state stores only tool ids, so dispatch substitutes the current declaration for the key held
- confidence: sure

## Offhand deduplication drops distinct capability gates
- where: packages/routing/src/contributions/useOffhandAction.ts:32 (mergedSpecs)
- scenario: Under one ActionsProvider, mount an untagged Space-for-hand caller and then a second caller declaring the same id and key with capability path.edit. In a mode that bars path.edit, the newer caller's variant is rejected and Space engages neither caller's hand. The earlier untagged variant should remain eligible, just as it does for two differently named tools sharing Space.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/useOffhandAction.ts
- size: function
- cause: hold equivalence ignores capabilities
- confidence: sure

## Same-mode leaving shortcuts suppress their own conflict warning
- where: packages/routing/src/contributions/modeShortcuts.ts:92 (createModeShortcutsContribution)
- scenario: Declare Enter for both commit and cancel in a strict mode → both actions have the same live rule and neither declines, so one outcome wins by order and the other becomes unreachable by keyboard. The conflict report excuses the collision because both bindings claim to yield. It should flag the conflicting commit and cancel bindings.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/modeShortcuts.ts
- size: line
- cause: leaving bindings marked as yielding even when their live rule guarantees consumption
- confidence: sure

## Machine shortcuts bind operations that do nothing in the resting mode
- where: packages/routing/src/contributions/modeShortcuts.ts:119 (createModeMachineShortcuts)
- scenario: Give a strict normal mode a commit shortcut of Enter and create the machine's shortcut contribution → mode.normal.commit is live in normal mode even though the machine opens no transaction there. Enter is consumed by the no-op commit instead of reaching a lower-ranked ambient binding.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/modeShortcuts.ts
- size: function
- cause: machine shortcut generation includes the resting mode's leaving roles
- confidence: sure

## Files read

packages/routing/src/contributions/assemble.ts
packages/routing/src/contributions/checkTags.ts
packages/routing/src/contributions/conflictSig.ts
packages/routing/src/contributions/eligibility.ts
packages/routing/src/contributions/heldModifier.ts
packages/routing/src/contributions/index.ts
packages/routing/src/contributions/merge.ts
packages/routing/src/contributions/modeShortcuts.ts
packages/routing/src/contributions/routedEntries.ts
packages/routing/src/contributions/types.ts
packages/routing/src/contributions/useContributions.ts
packages/routing/src/contributions/useOffhandAction.ts

<!-- done: 4 findings, files read: 12 -->
