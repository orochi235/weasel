## A failed outline registration is reported as an unregistered family when substitution succeeds
- where: packages/font/src/resolveFontVariant.ts:112 (missResolveResult)
- scenario: Register an outline-only family with a bad URL, let its load fail, and resolve it with a working default under the substitute policy. The warning says the requested family was never registered and asks for an atlas registration. It should identify the outline load failure and direct the caller to the existing outline registration.
- evidence: read
- severity: low
- fix: packages/font/src/registerFontWarnings.ts
- size: function
- cause: substitution diagnostics use atlas-only registration membership
- confidence: sure

## ResolveResult documents substitution as proof that the requested family was unregistered
- where: packages/font/src/resolveResult.ts:40 (ResolveResult.substituted)
- scenario: Register an atlas family whose only URL returns 404 and resolve it with a working default under the substitute policy. The result sets substituted even though the requested family was registered. A font picker following the field's documented condition can treat a load failure as a missing registration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: field contract describes only one cause of substitution
- confidence: sure

## Warmup can finish before the atlas selected after an outline failure has started
- where: packages/font/src/warmFonts.ts:74 (variantLoads)
- scenario: Explicitly enroll a family for canvas rasterization, declare its regular atlas lazily, and register italic outline bytes that fail to parse. Warm italic while that outline is idle. The pending outline initially demotes the synthetic italic atlas below canvas, so warmup waits only for the outline and resolves after it fails. The next render ranks the synthetic atlas first again, starts its fetch, and paints nothing while waiting. Warmup should fetch the atlas before returning.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit canvas branch skips reranking after outline failure
- confidence: sure

## Registry reset leaves promises for discarded registrations pending forever
- where: packages/font/src/registerFont.ts:28 (_resetFontRegistryForTests)
- scenario: Start a gated atlas fetch, call the exported test reset seam, release the fetch, and await the original registration or a warmFonts call already waiting on it. The fetched bitmap is closed correctly, but done exits because its load is no longer current, so the waiter never settles even after the fetch finishes. A lazy declaration dropped by the same reset also has no way to settle. Reset should settle discarded registrations as cancelled.
- evidence: read
- severity: low
- fix: packages/font/src/atlasState.ts
- size: function
- cause: reset forgets loads and declarations without settling their promises
- confidence: sure

## Atlas replacement can succeed with an image whose dimensions disagree with the metrics
- where: packages/font/src/registerFont.ts:174 (fetchVariant)
- scenario: Replace a working 512 × 512 atlas with valid metrics for that size and a stale 1024 × 1024 PNG from a different build. The promise resolves, the previous bitmap is closed, and glyph UVs and field scaling still use the 512 × 512 metrics. The replacement can draw the wrong texels across the entire face. The incompatible pair should fail and leave the previous face usable.
- evidence: read
- severity: medium
- fix: packages/font/src/fetchAtlasFace.ts
- size: function
- cause: decoded image size is never compared with the metrics page size
- confidence: sure

## A lazy substitute can trigger a missing-metrics warning while its atlas is still loading
- where: packages/font/src/resolveFontVariant.ts:116 (missResolveResult)
- scenario: Set a lazy atlas as the default and lay out text asking for an unregistered family. The substitution probe starts fetching the default and returns an awaiting miss. The font resolver suppresses its warning, but layoutEntries calls warnNoMetrics with the requested family, whose pending check is false. The warning says to register a font even though the default is already registered and this frame is only waiting for it.
- evidence: read
- severity: low
- fix: packages/text/src/layout/layoutEntries.ts
- size: line
- cause: the layout warning ignores the resolver's pending substitute
- confidence: sure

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

<!-- done: 6 findings, files read: 17 -->

