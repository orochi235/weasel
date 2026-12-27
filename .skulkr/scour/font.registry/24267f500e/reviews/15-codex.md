## Reset strands promises for atlas fetches that already started
- where: packages/font/src/registerFont.ts:32 (_resetFontRegistryForTests)
- scenario: Start an eager registration with a deferred fetch, then reset the registry before releasing the response. The decoded bitmap is discarded, but clearing loads makes done return before either settling callback. Awaiting the registration hangs even after the request finishes. The same happens to warmFonts after it wakes a lazy declaration. These fetches have already started, so the contract for an unused lazy declaration does not apply.
- evidence: read
- severity: low
- size: function
- cause: clearing active loads also disables settlement
- confidence: sure

## Substitution misdiagnoses a failed outline as an unregistered family
- where: packages/font/src/resolveFontVariant.ts:112 (missResolveResult)
- scenario: Register Brand through registerFontOutlines with a URL that fails to load, and set a working Inter atlas as the default. Once the failure settles, Brand text correctly substitutes Inter, but the warning says Brand was never registered and tells the developer to call registerFont. The resolver already has the outline failure status and can identify the broken outline registration.
- evidence: read
- severity: low
- fix: packages/font/src/registerFontWarnings.ts
- size: function
- cause: substitution diagnostics check atlas registrations only
- confidence: sure

## Warmup trusts an outline success after that registration is released
- where: packages/font/src/warmFonts.ts:76 (variantLoads)
- scenario: Keep a lazy atlas for Brand regular and load Brand bold through registerFontOutlines. Call warmFonts for Brand bold while the outline is ready and release the bold outline in the same turn, before awaiting warmup. loadFontOutlines has already returned a fulfilled ready promise. Warmup finishes on that stale status, leaving the regular atlas asleep. The synchronous export after warmup resolves starts loading the atlas and draws nothing on that pass.
- evidence: read
- severity: low
- size: function
- cause: warmup uses a settled status without checking the current face
- confidence: sure

## Small-text area taps lose their quarter-pixel ramp as the text shrinks
- where: packages/font/src/textSdf.ts:71 (AREA_TAPS_GLSL)
- scenario: Zoom an axis-aligned label until one pixel corresponds to two field units, such as a canvas face at 3 device pixels per em. aaW is capped at 0.5, so the tap ramp spans 0.25 field units or 0.125 device pixels. The tap centers remain 0.25 pixels apart. An edge moving between taps can sit in the gap between their ramps, so summed coverage stalls and then jumps as it moves, defeating the box filter that is meant to hold the stroke's ink steady through subpixel movement.
- evidence: read
- severity: medium
- fix: packages/font/src/textSdfWgsl.ts
- size: function
- cause: area tap width inherits the capped center-sample width
- confidence: sure

## Nonuniform scaling blurs glyph edges differently by direction
- where: packages/font/src/textSdf.ts:113 (glyphCoverageGlsl)
- scenario: Draw 24 device-pixel canvas-SDF text stretched fourfold horizontally. The field slopes on straight vertical and horizontal edges are 0.0625 and 0.25 field units per device pixel. The shader averages them to 0.15625 and uses that same transition width for both orientations. A vertical edge then antialiases over 2.5 pixels and a horizontal edge over 0.625 pixels, despite the documented one-pixel band. Both shaders share the calculation.
- evidence: read
- severity: medium
- fix: packages/font/src/textSdfWgsl.ts
- size: function
- cause: coverage assumes an orientation-independent field slope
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
