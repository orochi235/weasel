## warmFonts loads no atlas for a family whose outline face is registered but failed, though the resolver then draws from that family's atlas
- where: packages/font/src/warmFonts.ts:67 (variantLoads)
- scenario: `registerFontOutlines('Inter', {weight: 400}, badUrl)` plus `registerFont('Inter', {weight: 700, style: 'italic'}, …, {lazy: true})`; `await warmFonts([{family: 'Inter', weight: 400}])` → `hasFontOutlines` is true, so `variantLoads` returns only the outline load (which settles 'failed' and never rejects) and stops at `if (outlines || …) return out`. The resolver, though, finds `outlineFace` null and `outlineStatus` 'failed' (not pending), falls through to `farPick` and `atlasServe`, which wakes the lazy 700-italic atlas and returns a pending miss. warmFonts resolves, and the synchronous render it was called for draws nothing. The same early return also skips the `'substitute'` fallback's load. It should gate on the outline's settled status (as the resolver does), not on whether one is registered.
- evidence: read (resolveFontVariant.ts:56-63 vs warmFonts.ts:61-71; outlineRegistry.ts hasFontOutlines answers true for a failed slot)
- severity: low
- fix: packages/font/src/warmFonts.ts
- size: function
- cause: registered vs servable outline face conflated; tier order drifted from the resolver
- confidence: sure

## warmFonts treats an explicitly enrolled canvas family as served even where the canvas tier can't run, so the atlas and substitute loads it would need are skipped
- where: packages/font/src/warmFonts.ts:67 (variantLoads)
- scenario: a family enrolled with the canvas tier that also has a lazy atlas (or relies on `'substitute'`), warmed in an environment with no canvas to rasterize into → `isExplicitCanvasFont` returns early with nothing loaded. The resolver only takes that tier when `tryDynamicFace` returns a face ("With no canvas to rasterize into, the tier is skipped", resolveFontVariant.ts:30) and otherwise goes on to `farPick` / substitution, which then serve a pending miss. The docstring promises warmFonts follows "the same tiers, in the same order".
- evidence: read
- severity: low
- fix: packages/font/src/warmFonts.ts
- size: line
- cause: resolver tier condition not mirrored
- confidence: likely

## An explicit default whose registered atlas failed to load is reported as "never registered"; the self-unusable warning is unreachable
- where: packages/font/src/resolveFontVariant.ts:121 (missResolveResult)
- scenario: `setDefaultFontFamily('Inter')`; `registerFont('Inter', {weight: 400}, badMetricsUrl, …)` fails; text set in Inter → the failed variant leaves `variantKeysOf` empty, so `fallback === family` with `fontRegistry.has('Inter')` false → `warnUnregisteredDefaultOnce` says Inter "was never registered … names a family with no registered variants at all" and tells the author to call registerFont, which they did; the real cause (the URLs failed) goes unmentioned. Conversely `fontRegistry.has(family)` true means `farPick` already found a face, so `warnSelfUnusableDefaultOnce` can never fire. The branch should use `isRegisteredFamily(family)` (as `warnMissingFamilyOnce` does) and say the atlas failed to load.
- evidence: read (familyFace.ts farPick returns a face for any non-empty key set; registerFont.ts failures drop the key from loads)
- severity: low
- fix: packages/font/src/resolveFontVariant.ts, packages/font/src/registerFontWarnings.ts
- size: function
- cause: wrong predicate for "registered"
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

<!-- done: 3 findings, files read: 17 -->
