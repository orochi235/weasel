## Modifier alternatives engage the tool but block its plain drag
- where: packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)
- scenario: Override `tool.offhand.hand` with `{ kind: 'keyHeld', key: ['Shift', 'Alt'] }`. Either modifier engages Hand, but neither relaxes its plain drag because the override names two keys. Dragging while holding either key should pan, just as it does when the same key is the sole trigger.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts, packages/routing/src/interactions/actions/activeToolContext.tsx, packages/routing/src/tools/routing/reflection/conflicts.ts
- size: design
- cause: hold state records the tool id without the matched key
- confidence: sure

## Same-key holds with different capability gates are collapsed
- where: packages/routing/src/contributions/useOffhandAction.ts:32 (mergedSpecs)
- scenario: Two callers share an ActionsProvider and declare the same tool id and Space. The newer caller gates its hold on `path.edit` and the older leaves it ungated. In a mode that bars `path.edit`, the newer binding is filtered out and Space engages neither. The older caller's permitted hold should still be available.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/useOffhandAction.ts
- size: function
- cause: hold deduplication ignores capability gates
- confidence: sure

## A tool installed in both slots loses its focused binding tier
- where: packages/routing/src/contributions/routedEntries.ts:23 (routedEntries)
- scenario: Pass the same custom tool object with `eligibility: {}` in a `useTools` registry and its ambient list, an explicitly supported configuration. When focused, `useTools` merges its focus and always roles and reports it as routed. SceneCanvas dispatch selects only the ambient copy, which has `always` and no `focus`. Its binding competes at ambient priority and can lose to a contextual ambient action that it should outrank.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useTools.ts
- size: function
- cause: dispatch replaces a slotted copy where tool assembly combines its eligibility
- confidence: sure

## A resting-mode leaving shortcut can swallow an ordinary key
- where: packages/routing/src/contributions/modeShortcuts.ts:119 (createModeMachineShortcuts)
- scenario: Build a machine with a strict `normal` mode declaring `cancel.shortcut: 'Escape'` and install its shortcuts alongside an ambient Escape action that clears selection. In normal mode the contextual cancel action wins, but `machine.cancelMode()` has no open transaction to cancel and does nothing. Escape should reach the selection action because the resting mode has no session to leave.
- evidence: read
- severity: low
- fix: packages/routing/src/contributions/modeShortcuts.ts
- size: function
- cause: machine shortcut construction treats the resting mode as a leaving target
- confidence: sure

## An array-valued overlay is split into its elements
- where: packages/routing/src/contributions/useContributions.ts:137 (useContributions)
- scenario: A custom kernel uses `Contribution<readonly Point[]>` with a polyline's point array as its one overlay, as allowed by the generic overlay type. `overlays()` spreads the array and returns individual points even though its declared result is an array of polylines. The renderer should receive the polyline as one overlay.
- evidence: read
- severity: low
- fix: packages/routing/src/contributions/types.ts
- size: design
- cause: the single overlay and overlay list share the same runtime shape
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
