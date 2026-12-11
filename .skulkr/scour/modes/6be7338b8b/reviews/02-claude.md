## `IMPLICIT_TAGS` and `SHIPPED_TAGS` are shared module arrays left mutable, unlike the frozen presets
- where: packages/modes/src/capabilities.ts:4 (SHIPPED_TAGS), packages/modes/src/capabilities.ts:25 (IMPLICIT_TAGS)
- scenario: the presets were deeply frozen (2026-11-20 ruling) because every registry on the page shares them, but the two tag lists every registry also shares are plain arrays: `readonly`/`as const` is type-only. A JS caller (or a TS one casting) doing `(IMPLICIT_TAGS as string[]).push('creates-paths')` widens every mode in every registry at once. It is also answered two ways afterward: `eligibleForMode`/`isToolEligible` rebuild the allowed set per call and see the new tag immediately, while `createActiveModeReader` (what `<SceneCanvas modes>` gates on) keeps serving the cached `allowedCapabilities` until the next `setMode`, so the palette and the canvas disagree about the same tool. Should be `Object.freeze`d like `DEFAULT_MODES`, so the push throws.
- evidence: read
- severity: low
- fix: packages/modes/src/capabilities.ts
- size: line
- cause: unfrozen shared constants
- confidence: sure

## Files read
packages/modes/src/capabilities.ts
packages/modes/src/decorations.ts
packages/modes/src/eligibility.ts
packages/modes/src/index.ts
packages/modes/src/modeDefinition.ts
packages/modes/src/pbt.fixture.ts
packages/modes/src/presets/default.ts
packages/modes/src/registry.ts
packages/modes/src/scopingLayer.ts

<!-- done: 1 findings, files read: 9 -->
