## registerFont resolves at once for held URLs whose replacement fetch is still running
- where: packages/font/src/registerFont.ts:136 (registerFont)
- scenario: `registerFont('F', v, a.json, a.png)` lands; `registerFont('F', v, b.json, b.png, { replace: true })` starts fetching b; a second caller then runs `registerFont('F', v, b.json, b.png)` (same URLs, which the doc calls a no-op). `claimFontUrls` returns false, `registry.get('F').has(key)` is true (the old a face), so it returns `Promise.resolve()` before b has landed. The caller renders believing b is in place and draws with a's atlas; if b's fetch fails the caller never hears of it. It should join the running load (`loads.get(family)?.get(key)`) before short-circuiting on a landed face, as the lazy path already does.
- evidence: read
- severity: low
- fix: packages/font/src/registerFont.ts
- size: line
- cause: landed-check precedes the running-load check
- confidence: sure

## An eager `replace` on a lazily declared variant fetches nothing
- where: packages/font/src/registerFont.ts:158 (replaceVariant)
- scenario: `registerFont('F', v, a.json, a.png, { lazy: true })`, then `await registerFont('F', v, b.json, b.png, { replace: true })` (no `lazy`, so eager by the doc: "other URLs throw unless `replace` is set, which fetches them"; "Eager by default: both files are fetched now"). `replaceVariant` finds the lazy declaration, swaps its URLs and returns its promise; nothing is fetched, so the await hangs until some text happens to resolve the face, and never settles if none does. `opts.lazy` is never consulted on the replace path; an eager replace of a declaration should consume it through `loadVariant`.
- evidence: read
- severity: medium
- fix: packages/font/src/registerFont.ts
- size: function
- cause: replace path ignores `opts.lazy`
- confidence: sure

## warmFonts stops at a registered outline face or explicit canvas enrollment even where resolution falls past them to a far atlas face
- where: packages/font/src/warmFonts.ts:67 (variantLoads)
- scenario: resolution (`missResolveResult`) uses the explicit canvas tier only when `tryDynamicFace` returns a face (skipped with no canvas to rasterize into), and the outline tier only when the face loaded (a `'failed'` outline falls through). In both cases it goes on to `farPick` and wakes that lazily declared atlas variant. `variantLoads` returns on `outlines || isExplicitCanvasFont(family)` without starting that far atlas load, so `warmFonts([{ family, weight, style }])` resolves and the synchronous render it was meant to prepare (`renderSceneToPixels`, an export) then lands on a pending miss and draws the text as nothing. The doc promises "the same tiers, in the same order".
- evidence: read
- severity: low
- fix: packages/font/src/warmFonts.ts
- size: function
- cause: early return doesn't mirror resolve's fall-through conditions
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
