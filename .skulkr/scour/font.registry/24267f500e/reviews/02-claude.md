## `registerFont(..., { lazy: true, replace: true })` on a landed or eagerly fetching variant fetches at once, dropping `lazy`
- where: packages/font/src/registerFont.ts:128 (registerFont → replaceVariant)
- scenario: a variant registered eagerly has landed (or its fetch is running); the app calls `registerFont(f, v, newMetrics, newAtlas, { lazy: true, replace: true })` to point it at another atlas that should load on first use. `claimFontUrls` returns true, `replaceVariant` finds no lazy declaration, and `loadVariant` fetches both files now. `lazy` is honored only when the variant happened to still be declared lazily. Expected: either the new URLs wait for first use like any lazy registration, or the docs say `replace` overrides `lazy`.
- evidence: read
- severity: low
- fix: packages/font/src/registerFont.ts
- size: function
- cause: replace path ignores opts.lazy
- confidence: sure

## Explicit default family that is registered but has no landed atlas gets the "was never registered" warning
- where: packages/font/src/resolveFontVariant.ts:128 (missResolveResult, `fallback === family` branch)
- scenario: `setDefaultFontFamily('Brand')`; `registerFont('Brand', …)` with a bad URL, so the fetch fails. `fontRegistry` has no 'Brand' entry. A request for 'Brand' then falls through to `warnUnregisteredDefaultOnce`, which says `setDefaultFontFamily("Brand") names a family with no registered variants at all` and tells the user to call `registerFont`, which they already did. The same wrong message goes out for a default served only by outlines (`registerFontOutlines`) when the requested variant is missing. The branch tests `fontRegistry.has(family)`, meaning "has a landed atlas", where it means "was registered". It should test `isRegisteredFamily(family)` (or outlines/canvas), as `warnMissingFamilyOnce` and `warnUnusableDefaultOnce` do.
- evidence: read
- severity: low
- fix: packages/font/src/resolveFontVariant.ts
- size: line
- cause: landed-atlas test used for "registered"
- confidence: sure

## `warmFonts` skips the far-pick atlas load for an explicitly canvas-enrolled family that resolution then draws from
- where: packages/font/src/warmFonts.ts:67 (variantLoads)
- scenario: family F is enrolled with `registerCanvasFont`-style explicit enrollment and also has a lazily registered atlas face 700/italic. Where the dynamic tier can't rasterize (no canvas, so `tryDynamicFace` returns undefined), `missResolveResult` falls through to `farPick` and draws the 700/italic atlas face. `variantLoads` returns at `if (outlines || isExplicitCanvasFont(family)) return out;` without waking that face. So `warmFonts([{ family: F }])` resolves, the face is still only declared, and a synchronous render draws nothing for that run. The function says it mirrors `resolveFontVariantInternal`'s tiers, but that tier depends on whether a canvas exists, and `isExplicitCanvasFont` alone doesn't capture it.
- evidence: read
- severity: low
- fix: packages/font/src/warmFonts.ts
- size: line
- cause: explicit-canvas gate ignores canvas availability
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
