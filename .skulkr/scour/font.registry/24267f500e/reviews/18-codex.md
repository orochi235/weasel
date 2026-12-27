## Reset leaves an eager atlas registration pending even after its fetch finishes
- where: packages/font/src/registerFont.ts:28 (_resetFontRegistryForTests)
- scenario: A test starts an eager registration with a deferred fetch, resets the registry before the fetch resolves, then releases the fetch and awaits the registration as part of cleanup. The obsolete bitmap is discarded, and done returns before settling the public promise because the load map was cleared. An eager operation that actually started must settle when retired or when its fetch finishes. This differs from an unused lazy declaration whose load never starts.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clearing load identity also disables promise settlement
- confidence: sure

## Substitution tells users to register an outline family whose load already failed
- where: packages/font/src/resolveFontVariant.ts:112 (missResolveResult)
- scenario: Register an outline-only family with registerFontOutlines, let its font URL fail, and resolve that family with a usable substitute configured. The resolver warns that the family "is not registered" and tells the caller to call registerFont because it checks only atlas registrations. The warning should identify the failed outline load and direct the caller to its URL or bytes, as the warning already does when the same failed face is the default.
- evidence: read
- severity: low
- fix: packages/font/src/registerFontWarnings.ts
- size: function
- cause: substitution diagnostic reduces registration state to atlas membership
- confidence: sure

## Area coverage undersizes the tap ramps for zoomed-out text
- where: packages/font/src/textSdf.ts:71 (AREA_TAPS_GLSL)
- scenario: Render an upright Inter stem about 0.6 field units wide at a zoom where one screen pixel spans 2 field units. The four tap centers are spaced 0.25 screen pixel apart, so each linear ramp should span 0.5 field units to cover its quarter pixel. The code computes a band of at most 0.25 field units (0.125 screen pixel) because aaW is capped at the threshold. A 0.3-pixel stem centered on a tap gives 0.25 coverage, while moving it halfway between taps gives about 0.35, even though the entire stem remains in the same pixel. Both shaders vary the stem's weight as it moves through the pixel.
- evidence: read
- severity: medium
- fix: packages/font/src/textSdfWgsl.ts
- size: line
- cause: area tap width inherits the center sample's clamped smoothing width
- confidence: sure

## Pending substitution reports the requested weight and style as the selected face
- where: packages/font/src/resolveFontVariant.ts:117 (missResolveResult)
- scenario: Declare a lazy 400/normal atlas as the default and request 450/normal in a missing family. The recursive lookup starts the default family's 400/normal load because the weights are in the same bucket, but awaiting advertises 450/normal. If the default family also has an idle 450 outline, facesOf in packages/text/src/textToPath.ts can start and await that unrelated outline. The pending identity should name the 400 atlas that will serve the run.
- evidence: read
- severity: low
- fix: packages/font/src/resolveResult.ts
- size: function
- cause: pending atlas resolution discards the chain's selected variant
- confidence: sure

## Fixture registration leaves fetch and bitmap mocks installed after mock teardown
- where: packages/font/src/testing/registerTestFont.ts:18 (registerTestFont)
- scenario: The property suite in packages/font/src/resolveGlyph.pbt.test.ts installs this fixture in beforeEach and calls vi.restoreAllMocks in afterEach. The helper assigns vi.fn directly to global.fetch and global.createImageBitmap, so restoration leaves both replacements installed. Any further fetch in the same environment still returns the two-glyph fixture for JSON or rejects an unrelated URL. The helper should make its stubs restorable through the test's teardown.
- evidence: read
- severity: low
- fix: packages/font/src/resolveGlyph.pbt.test.ts
- size: function
- cause: direct global assignments bypass Vitest's restoration
- confidence: sure

## Cached resolution types allow writes that throw for exact atlas matches
- where: packages/font/src/resolveFontVariant.ts:183 (cachedFontVariant)
- scenario: A caller reads cachedFontVariant and tries to clear the synthetic italic flag before forwarding the resolution. TypeScript accepts result.synthetic.italic = false because Readonly<ResolveResult> is shallow. The write throws when the result comes from sharedExactResult, which freezes synthetic, and succeeds for ordinary fallback results. The types should reject nested writes on this read-only surface.
- evidence: read
- severity: low
- fix: packages/font/src/resolveResult.ts
- size: design
- cause: shallow readonly type over frozen nested records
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
