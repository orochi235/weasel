# font_3 findings

## A lazy registration whose load fails rejects a promise nobody holds, unlike an eager one
- where: packages/font/src/registerFont.ts:143 (registerFont, lazy branch)
- scenario: `registerFont('Inter', {weight: 700}, badJson, badPng, { lazy: true })` called fire-and-forget. That is the normal way to call it, since the docs say the promise never settles for a face no text uses. Text later asks for Inter 700 and `wakeVariant` starts the load. The fetch fails and `settle` forwards the rejection into the declaration's own `new Promise`, which has no handler. Result: "Uncaught (in promise)" in a browser, and under Node's default `--unhandled-rejections=throw` the process dies (for example a server render). An eager fire-and-forget `registerFont` with the same bad URLs raises no unhandled rejection, because `loadVariant` already attaches a rejection handler to `load`. The two paths answer the same failure in two different ways.
- evidence: read
- severity: medium
- fix: packages/font/src/registerFont.ts
- size: line
- cause: declaration promise has no handler attached of its own
- confidence: likely

## The "never registered" warning fires for a default family that was registered, or is an outline/canvas family
- where: packages/font/src/resolveFontVariant.ts:119 (missResolveResult, `fallback === family` branch)
- scenario: under the `'substitute'` policy, `setDefaultFontFamily('Brand')` is set and `registerFont('Brand', …)` was called, but every atlas load failed (bad URL). Or the default is an outline-only family (`registerFontOutlines`) or a canvas family that lacks the requested weight. `fontRegistry.has('Brand')` is false in all of these, so the code calls `warnUnregisteredDefaultOnce`. That warning says the family "was never registered … names a family with no registered variants at all" and tells the user to call `registerFont`, when the real fix is the failing URLs or the missing outline variant. The same conflation is at :107: a fallback that is registered but whose loads all failed counts as `fallbackServed`, so the warning says it "has no variant that can serve" and tells the user to bake that variant. Should test `isRegisteredFamily` / canvas / outline membership, and name the load failure where one is recorded (`familyFailure`).
- evidence: read
- severity: low
- fix: packages/font/src/resolveFontVariant.ts, packages/font/src/registerFontWarnings.ts
- size: function
- cause: registry membership used as "registered"
- confidence: likely

## warmFonts skips the family's own far atlas for an explicit canvas family where no canvas exists
- where: packages/font/src/warmFonts.ts:68 (variantLoads)
- scenario: a family enrolled with `registerCanvasFont` that also has atlas variants registered lazily (say only 400). A synchronous render runs without a canvas to rasterize into (a worker, or server-side `renderSceneToPixels`) and asks for weight 700. `resolveFontVariant` uses the explicit canvas tier only when `tryDynamicFace` returns a face. With no canvas that tier is skipped and resolution falls through to `farPick` and the lazy atlas. `variantLoads` returns as soon as `isExplicitCanvasFont(family)` is true, so `warmFonts([{family, weight: 700}])` resolves without loading that atlas. The render then draws nothing, which is what `warmFonts` exists to prevent. A registered but failed outline face (status not idle/loading) diverges the same way via `outlines`. The docstring claims "the same tiers, in the same order, as `resolveFontVariantInternal`".
- evidence: read
- severity: low
- fix: packages/font/src/warmFonts.ts
- size: line
- cause: tier test is enrollment, not whether the tier serves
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

<!-- done: 3 findings, files read: 17 -->
