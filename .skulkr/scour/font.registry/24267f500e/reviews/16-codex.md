## Reset strands registration promises whose atlas fetch already started
- where: packages/font/src/registerFont.ts:32 (_resetFontRegistryForTests)
- scenario: Start an eager registration or call warmFonts to wake a lazy one, then reset before the fetch settles → the fetch can finish or fail, but done sees its load is no longer current and returns without settling the public promise. The ruled-out case covers a declaration that was never used. Here the load started and callers awaiting it have no completion or cancellation signal after teardown.
- evidence: read
- severity: low
- fix: packages/font/src/atlasState.ts
- size: design
- cause: reset drops active load records without settling their promises
- confidence: sure

## A loading substitute triggers a premature no-metrics warning
- where: packages/font/src/resolveFontVariant.ts:117 (missResolveResult)
- scenario: Set lazily registered Inter as the default, then lay out text asking for an unregistered family → the resolver wakes Inter and returns a miss with awaiting set, but layoutEntries calls warnNoMetrics for the requested family. Its pending check sees no load under that name and logs that the text has no metrics and needs registration. The warning should wait for Inter's load to settle.
- evidence: read
- severity: low
- fix: packages/text/src/layout/layoutEntries.ts, packages/font/src/glyphWarnings.ts
- size: function
- cause: fallback pending state is omitted from the layout warning check
- confidence: sure

## Substitution tells outline-only users to register a family they already registered
- where: packages/font/src/resolveFontVariant.ts:112 (missResolveResult)
- scenario: Register only the regular outline for a family via registerFontOutlines, then request its italic face with a working substitute default → the warning says the family is unregistered and tells the user to call registerFont. The family is already known and lacks coverage for the requested variant. The same resolver recognizes that distinction through familyGapFor when the substitute cannot serve the request.
- evidence: read
- severity: low
- fix: packages/font/src/registerFontWarnings.ts
- size: function
- cause: substitution warning checks atlas membership only
- confidence: sure

## ResolveResult accepts conflicting sources that consumers interpret differently
- where: packages/font/src/resolveResult.ts:9 (ResolveResult)
- scenario: A caller can spread a successful atlas resolution and replace source with 'outline' while supplying an OutlineFace and retaining entry. glyphIn silently uses the outline, while code following the documented non-null entry contract still sees an atlas to upload. The public type should reject contradictory source and face fields.
- evidence: read
- severity: low
- fix:
- size: design
- cause: source and the face payloads are independently typed
- confidence: sure

## A pending substitute reports the requested weight instead of its selected atlas weight
- where: packages/font/src/resolveFontVariant.ts:117 (missResolveResult)
- scenario: Make Inter the default, declare its 400 atlas lazily, and register an idle 450 outline. Resolve an unregistered family's 450 text → Inter's 400 atlas wins the near match and starts loading, but awaiting names Inter 450. assertAtlasReady in glyphOutlines reads that identity and starts the 450 outline even though the pending atlas that will serve the run is Inter 400.
- evidence: read
- severity: low
- fix: packages/font/src/resolveResult.ts
- size: function
- cause: pending substitution copies the request instead of the selected face
- confidence: sure

## The small-text tap filter drops subpixel stems between taps
- where: packages/font/src/textSdf.ts:71 (AREA_TAPS_GLSL)
- scenario: Zoom out until a regular vertical stem covers 0.1 device pixel and the field changes by 2 units per pixel. The width cap on aaW makes the tap ramp only 0.125 pixel wide. With the stem centered between the taps at x = -0.125 and 0.125, even the closest samples are 0.075 pixel outside the stem and contribute zero. Shift the stem onto one tap and the pixel jumps to 0.25 coverage. The area path is meant to keep thin glyph ink stable through subpixel movement.
- evidence: read
- severity: low
- fix: packages/font/src/textSdfWgsl.ts
- size: function
- cause: capping the tap ramp leaves gaps between sampling footprints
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

<!-- done: 6 findings, files read: 17 -->
