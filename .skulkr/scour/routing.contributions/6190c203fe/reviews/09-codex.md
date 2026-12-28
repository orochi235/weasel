## An offhand shortcut with two modifier alternatives engages the tool but blocks its unmodified gestures
- where: packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)
- scenario: Give a custom pan tool an unmodified drag binding and rebind its Space hold to a keyHeld spec with key `['Alt', 'Shift']`. Holding Shift engages the tool, but its drag still forbids Shift because modifier relaxation only handles single-key overrides. Either shortcut should let the held pan tool drag.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/tools/routing/reflection/conflicts.ts
- size: design
- cause: held modifier inferred from the number of shortcut alternatives
- confidence: sure

## Consolidating identical offhand keys can discard the usable capability variant
- where: packages/routing/src/contributions/useOffhandAction.ts:32 (mergedSpecs)
- scenario: Two callers sharing an ActionsProvider declare the same tool id and hold key, with different capability tags. In a mode that allows the older caller's tag and bars the newer caller's tag, consolidation drops the older binding before dispatch can reject the newer one and fall through to the usable hold.
- evidence: read
- severity: medium
- size: function
- cause: deduplication omits capability tags
- confidence: sure

## A tool registered in both slots loses its focused priority at dispatch
- where: packages/routing/src/contributions/routedEntries.ts:23 (routedEntries)
- scenario: Pass the same tool object to `useTools` in both `registry` and `ambient`, as its options document. If the tool did not already declare focus eligibility, the registry copy gains it while the ambient copy gains only always eligibility. `useTools` merges their roles for its routed tool and overlay reads, but `routedEntries` keeps only the ambient copy for SceneCanvas dispatch. While focused, its binding competes at ambient priority and can lose to an earlier ambient binding instead of taking active priority.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useTools.ts
- size: function
- cause: slot overwrite discards eligibility already merged by the tools hook
- confidence: sure

## A resting mode's leave shortcut consumes a key without leaving
- where: packages/routing/src/contributions/modeShortcuts.ts:85 (createModeShortcutsContribution)
- scenario: Define the machine's normal mode as strict with an Enter commit shortcut and install `createModeMachineShortcuts`. In normal mode, Enter enables the generated commit action. `machine.commitMode()` has no open transaction and does nothing, but the action consumes Enter, so an ordinary ambient Enter binding cannot run.
- evidence: read
- severity: low
- size: line
- cause: leave bindings generated for the resting mode
- confidence: sure

## A soft mode's exit shortcut can hide its conflict with another mode's entry shortcut
- where: packages/routing/src/contributions/modeShortcuts.ts:92 (createModeShortcutsContribution)
- scenario: List a soft Notes mode with Enter as its exit key before a soft Edit mode with Enter as its entry key. Supply exit and enter handlers and omit canEnter. While Notes is active both actions are enabled, and the earlier exit action consumes Enter. The conflict checker excuses the pair because the exit binding declares that it yields, even though it always consumes the key whenever the entry could compete. Reversing the mode declarations reports the conflict and changes the winner.
- evidence: read
- severity: low
- size: function
- cause: unconditional yield marker on overlapping leave bindings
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

<!-- done: 5 findings, files read: 12 -->
