# Findings: font_3

## `registerFont(…, { replace: true })` on a lazily declared variant never fetches, even when the call is eager
- where: packages/font/src/registerFont.ts:155 (replaceVariant)
- scenario: `registerFont('Inter', 400, a.json, a.png, { lazy: true })`, then `await registerFont('Inter', 400, b.json, b.png, { replace: true })` (no `lazy`) before a synchronous `renderSceneToPixels`. `claimFontUrls` answers "replacing", `replaceVariant` finds the declaration, rewrites its URLs and returns the declaration's promise. Nothing fetches until text resolves the face, so the awaited promise never settles if the next step is the render that would have used it. The doc says other URLs with `replace` set are "fetches them", and the same call with matching URLs (no replace) does fetch eagerly through `loadVariant`. It should honor `opts.lazy`: rewrite the declaration only when the new call is lazy too, otherwise consume it with `loadVariant`. The opposite case also happens: `{ lazy: true, replace: true }` on a landed or fetching variant fetches at once.
- evidence: read
- severity: medium
- fix: packages/font/src/registerFont.ts
- size: function
- cause: replace path ignores opts.lazy
- confidence: sure

## A failed `replace` fetch makes `warmFonts(family)` reject while the family still renders from its landed face
- where: packages/font/src/registerFont.ts:178 (loadVariant failure handler)
- scenario: 'Inter' 400 is landed from A. `registerFont('Inter', 400, B…, { replace: true })` fails (a 404). `releaseFontUrls` gives the variant back A's URLs and the A face is still served, but `failures` records B's error under the key. From then on `familyFailure('Inter')` returns it and `warmFonts()` / `warmFonts(['Inter'])` reject at once, every time, until someone calls `registerFont` for that variant again. The family is fully usable. The failure should not be recorded, or should be cleared, when the variant still has a landed face.
- evidence: read
- severity: low
- fix: packages/font/src/registerFont.ts
- size: line
- cause: failure recorded over a still-landed face
- confidence: sure

## The real outline face for a weight loses to a faux-bold atlas face from the same family
- where: packages/font/src/resolveFontVariant.ts:200 (resolveFontVariantInternal)
- scenario: the family has an atlas for 400 normal and outline bytes registered for 700 normal (`hasFontOutlines('F', 700, 'normal')`). A request for 700: `chainPick` takes the `at(400, style)` step and returns the 400 atlas with `bold: true`. The outline tier in `missResolveResult` is never reached, so text draws synthetic bold when the real 700 face is available. `missResolveResult`'s own comment ranks the outline tier "above every fallback below because it is the *real* face". The chain's synthetic steps should not outrank an outline face registered for the exact variant. `warmFonts`' `variantLoads` has the same order, so it loads the outline face and then resolution doesn't use it.
- evidence: read
- severity: low
- fix: packages/font/src/resolveFontVariant.ts, packages/font/src/warmFonts.ts
- size: function
- cause: synthetic chain steps ranked above an exact outline face
- confidence: likely

## `warmFonts` stops at an explicitly enrolled canvas family that resolution goes past when no canvas exists
- where: packages/font/src/warmFonts.ts:69 (variantLoads)
- scenario: with no canvas (a worker, or Node running `renderSceneToPixels`), `tryDynamicFace` returns undefined, so resolution of an explicitly enrolled canvas family that also has lazily registered atlas variants carries on to `farPick`, `atlasPending` and the substitute family. `variantLoads` returns at `isExplicitCanvasFont(family)` before any of those, so `warmFonts([{ family }])` resolves without loading the atlas or the fallback, and the synchronous render it was meant to prepare draws nothing. It should mirror resolution: skip only when the dynamic tier actually serves the face.
- evidence: read
- severity: low
- fix: packages/font/src/warmFonts.ts
- size: line
- cause: tier order diverges from resolveFontVariantInternal
- confidence: likely

## Fallback warn-once keys grow without bound, and warnings repeat for every distinct weight
- where: packages/font/src/registerFontWarnings.ts:13 (warnMissingFamilyOnce and siblings)
- scenario: text in an unregistered family whose weight is animated or set from a slider (variable weights such as 401.5, 402, …) resolves every frame at a new weight. Each weight claims a new `substituted|family|weight|style` key in `warnedFallbacks`, which is never pruned, and each logs a fresh console warning. The set grows for the life of the page, and the console floods during the animation the guard exists to prevent. The key should not include the exact weight (key by family and style, or by the weight bucket), or the set needs a bound.
- evidence: read
- severity: low
- fix: packages/font/src/registerFontWarnings.ts, packages/font/src/fallback.ts
- size: function
- cause: warn-once key includes unbounded weight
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

<!-- done: 5 findings, files read: 17 -->
