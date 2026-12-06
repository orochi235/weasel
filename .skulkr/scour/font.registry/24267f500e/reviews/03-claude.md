# font_3 findings

## An eager `registerFont(..., { replace: true })` over a lazy declaration fetches nothing
- where: packages/font/src/registerFont.ts:155 (replaceVariant)
- scenario: `registerFont('Inter', 400, a.json, a.png, { lazy: true })`, then `registerFont('Inter', 400, b.json, b.png, { replace: true })` (no `lazy`). `replaceVariant` finds the lazy declaration, swaps its URLs and returns its promise, so nothing is fetched until text asks for the face; the second call's eager default is dropped. The doc says eager registration fetches "now" and that `replace` "fetches them". A caller awaiting the second call (to then render synchronously) waits forever if no text uses the face.
- evidence: read
- severity: medium
- fix: packages/font/src/registerFont.ts
- size: function
- cause: replace path ignores `opts.lazy`
- confidence: sure

## The explicit default family whose atlases all failed is reported as "never registered"
- where: packages/font/src/resolveFontVariant.ts:121 (missResolveResult)
- scenario: `setDefaultFontFamily('Brand')`, `registerFont('Brand', 400, badUrl, badUrl)` fails, policy `'substitute'`. Text in Brand 400: no keys (failed loads leave `loads`/`registry`), not pending, `fallback === family`, `fontRegistry.has('Brand')` is false, so `warnUnregisteredDefaultOnce` says Brand "was never registered … Call registerFont("Brand", …)" — but it was registered and its fetch failed. The branch tests registry membership where it means registration; `isRegisteredFamily` is what answers "was registerFont called". The same holds for a default that is an outline-only or canvas family missing this variant.
- evidence: read
- severity: low
- fix: packages/font/src/resolveFontVariant.ts, packages/font/src/registerFontWarnings.ts
- size: line
- cause: registry membership used for "registered"
- confidence: sure

## Under `'substitute'` with no usable fallback family, a miss is silent
- where: packages/font/src/resolveFontVariant.ts:83 (missResolveResult)
- scenario: no `setDefaultFontFamily`, and the only registered atlas family failed to load (or the app registered only outline/canvas families). `firstRegisteredFamily()` skips families with no landed or pending atlas and returns null; neither the `fallback !== null` branch nor the `fallback === family` branch runs, so text renders nothing and no warning fires. Every other path where substitution yields nothing warns.
- evidence: read
- severity: low
- size: line
- cause: null fallback has no warning branch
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
