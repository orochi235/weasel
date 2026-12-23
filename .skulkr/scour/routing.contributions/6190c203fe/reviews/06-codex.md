## An offhand override with two modifier keys makes ordinary tool bindings unreachable
- where: packages/routing/src/contributions/heldModifier.ts:31 (heldModifierFor)
- scenario: Override a tool's offhand trigger with a keyHeld spec accepting either Alt or Shift, with optional modifiers. Either key engages the tool, but the two-key list produces no held modifier, so the tool's unmodified drag refuses either key's modifier flag.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts, packages/routing/src/interactions/actions/activeToolContext.tsx, packages/routing/src/tools/routing/reflection/conflicts.ts
- size: design
- cause: binding assembly lacks the key that started the hold
- confidence: sure

## Stacking held tools leaves the newest tool unable to match an ordinary drag
- where: packages/routing/src/contributions/assemble.ts:27 (scopeBindings)
- scenario: Hold Shift for one offhand tool and then Alt for a second tool whose drag declares no modifiers. Both holds are allowed because modifier triggers accept other modifiers. The second tool's drag admits Alt alone and rejects the still-held Shift, so the newest hold cannot handle the drag.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/heldModifier.ts
- size: design
- cause: each binding accounts for only its own hold
- confidence: sure

## Rebinding an engaged offhand tool changes modifier matching before its original key is released
- where: packages/routing/src/contributions/heldModifier.ts:28 (heldModifierFor)
- scenario: Engage a tool with Shift, then change its override to Space while Shift is still held. The active hold retains its original key and tool id, but the next drag reads the current Space override and refuses the Shift flag. The original hold should continue to interpret its actual key until release, or the rebind should explicitly end that hold.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts, packages/routing/src/interactions/actions/activeToolContext.tsx
- size: design
- cause: live hold rereads mutable binding configuration
- confidence: sure

## Offhand deduplication discards distinct capability gates
- where: packages/routing/src/contributions/useOffhandAction.ts:32 (mergedSpecs)
- scenario: Under one ActionsProvider, an older caller declares Space for hand with no capability requirement, and a newer caller declares the same hold with path.edit. In a mode that bars path.edit, the newer binding is declined and the older caller's allowable binding has already been removed. Distinct gates need to survive so the dispatcher's normal fallthrough can reach the older binding.
- evidence: read
- severity: medium
- size: function
- cause: hold equivalence ignores capabilities
- confidence: sure

## Rebinding a mode shortcut drops its between-gestures safeguard
- where: packages/routing/src/contributions/modeShortcuts.ts:144 (shortcutAction)
- scenario: Rebind the crop commit key with the supported key('Mod+Enter') override. The override replaces the full gesture spec, including BETWEEN_GESTURES, so the replacement can commit the crop transaction while a tool gesture is still in flight. The same mode action on its original key is filtered out during that gesture.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/bindingOverrides.ts
- size: design
- cause: action lifecycle constraint stored only on a replaceable spec
- confidence: likely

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

<!-- done: 5 findings, files read: 10 -->
