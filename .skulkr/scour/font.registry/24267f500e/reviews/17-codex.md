## A retry can claim new URLs while still joining the failed fetch
- where: packages/font/src/registerFont.ts:186 (fetchVariant)
- scenario: An atlas load fails, and another registration of the same variant runs in the microtask between fetchVariant's rejection and loadVariant's done handler. The old URL claim has already been released, so registerFont accepts the retry URLs, but loads still holds the failed fetch and the retry joins it. The retry rejects without fetching its URLs, and those URLs stay claimed even though no registration ever loaded them. Release the old claim together with retiring its load so a registration can either join the old load or start the new one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: URL claim and active load retired in separate promise jobs
- confidence: sure

## A pending substitute triggers a premature missing-metrics warning
- where: packages/font/src/resolveFontVariant.ts:117 (missResolveResult)
- scenario: Set a lazy Inter atlas as the default and lay out a run asking for an unavailable family. Resolution wakes Inter and returns awaiting, but layoutEntries calls warnNoMetrics with the requested family alone. That family's isFontPending is false, so the first layout warns that the run has no metrics before the substitute is ready. Pending substitution should suppress the no-metrics warning until the load settles.
- evidence: read
- severity: low
- fix: packages/text/src/layout/layoutEntries.ts, packages/font/src/glyphWarnings.ts
- size: function
- cause: pending substitute identity lost before warning
- confidence: sure

## Substitution diagnostics misidentify a failed outline registration
- where: packages/font/src/resolveFontVariant.ts:112 (missResolveResult)
- scenario: Register a family's outline bytes, let their parse fail, and request that family with a usable default atlas set. The substitution succeeds, but the warning says the family was never registered and tells the caller to bake an atlas. The failed outline registration is known to outlineStatus, and the diagnostic should point to its bytes or URL, as it does for a failed default outline.
- evidence: read
- severity: low
- fix: packages/font/src/registerFontWarnings.ts
- size: function
- cause: substitution warning classifies only atlas registrations
- confidence: sure

## The substituted result documents a narrower condition than the resolver implements
- where: packages/font/src/resolveResult.ts:40 (ResolveResult)
- scenario: Register an atlas for Inter, let its fetch fail, then resolve Inter with a usable default family. The returned substituted field is populated even though Inter was registered. A caller relying on the field's documented condition diagnoses a missing registration instead of recognizing that the registered family was unusable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: substitution documentation omits failed registrations
- confidence: sure

## Reset strands registrations whose atlas fetch actually finishes
- where: packages/font/src/registerFont.ts:32 (_resetFontRegistryForTests)
- scenario: Start an eager atlas registration with a deferred fetch in a test, reset the registry, then release the fetch and await its registration promise to finish cleanup. fetchVariant discards and closes the decoded bitmap, but done skips settlement because loads was cleared. The await hangs even though the fetch finished. This differs from an untouched lazy declaration, where no fetch started and the documented wait for first use still applies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: settlement guarded by registry ownership even after the active fetch finishes
- confidence: sure

## Variant warmup can finish while a newly preferred atlas is still lazy
- where: packages/font/src/warmFonts.ts:76 (variantLoads)
- scenario: Start warmFonts for a family with a deferred outline load. While that load is pending, lazily register a baked atlas for the exact same variant. When the outline becomes ready, warmFonts resolves without starting the atlas. The synchronous render immediately afterward prefers the exact atlas, starts its fetch, and draws nothing. Warmup already retries selection after outline failure and also needs to account for a different winning face after outline success.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline success treated as proof it still wins tier selection
- confidence: sure

## Clamping the center-sample width also narrows the area filter at high minification
- where: packages/font/src/textSdf.ts:71 (glyphCoverageGlsl)
- scenario: Zoom a small canvas-SDF label out until the shader reads about two field units per pixel. The documented quarter-pixel area filter should use a ramp 0.5 field units wide, but the center-sample clamp caps aaW at 0.5 and the tap ramp becomes 0.25 field units wide. The taps leave gaps between the ramps along a pixel axis, so a sufficiently thin stem between adjacent taps can contribute no coverage and reappear as it moves across the pixel.
- evidence: read
- severity: low
- fix: packages/font/src/textSdfWgsl.ts
- size: function
- cause: area tap width derived from the clamped center-sample width
- confidence: likely

## Files read

packages/font/src/metrics.entry.ts
packages/font/src/pbt.fixture.ts
packages/font/src/registerFont.ts
packages/font/src/registerFontWarnings.ts
packages/font/src/resolveFontVariant.ts
packages/font/src/resolveGlyph.ts
packages/font/src/resolveResult.ts
packages/font/src/sfnt.entry.ts
packages/font/src/test-seams.ts
packages/font/src/testing/dynamic.ts
packages/font/src/testing/registerTestFont.ts
packages/font/src/textSdf.ts
packages/font/src/textSdfWgsl.ts
packages/font/src/textureCacheKey.ts
packages/font/src/textureSink.ts
packages/font/src/variantKey.ts
packages/font/src/warmFonts.ts

<!-- done: 7 findings, files read: 17 -->
