## The older held tool draws over the newer held tool
- where: packages/routing/src/contributions/useContributions.ts:134 (useContributions)
- scenario: Hold two tools whose overlay layers overlap at the same position. Assembly puts the newest hold first, so its binding wins a specificity tie. The overlay collector also emits it first, so the older hold draws over it in the canvas layer stack. The newer hold should draw above the older hold while preserving the declared layer order within each tool.
- evidence: read
- severity: medium
- size: function
- cause: routing precedence reused as back-to-front draw order
- confidence: sure

## An offhand override with multiple modifier keys leaves held gestures blocked
- where: packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)
- scenario: Override the hand tool's offhand binding with a keyHeld spec whose key array is ['Shift', 'Alt']. Either key can engage the hand tool, but the length check returns null and a plain drag rejects the modifier still held. The hand's drag should allow the modifier that engaged it.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts
- size: design
- cause: modifier inference assumes a single trigger key
- confidence: sure

## Merging equivalent offhand keys can retain stale capability restrictions
- where: packages/routing/src/contributions/useOffhandAction.ts:32 (mergedSpecs)
- scenario: Two callers sharing an ActionsProvider declare Space for the same hand tool. The older caller updates its entry to permit the hold in the current mode, while the newer caller still lists a capability the mode bars. The merge discards the older caller's now-allowed hold because it compares only tool id and key, so only the barred candidate reaches matching. The allowed declaration should remain available for that mode.
- evidence: read
- severity: medium
- size: function
- cause: deduplication ignores capability gates
- confidence: sure

## The overlay-position contract promises a collapse that changes paint order
- where: packages/routing/src/contributions/types.ts:81 (OverlayPosition)
- scenario: Render without a selection overlay, with an active tool's 'top' layer overlapping an ambient entry's 'before-selection' layer. If both positions collapsed to 'top' as documented, the ambient layer would draw after the active layer. The canvas instead appends the entire 'before-selection' bucket ahead of the 'top' bucket, so the active layer draws over it. The contract should describe the bucket order, or the canvas should merge buckets before ordering by scope.
- evidence: read
- severity: low
- size: line
- cause: fallback documentation omits retained bucket ordering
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

<!-- done: 4 findings, files read: 10 -->
