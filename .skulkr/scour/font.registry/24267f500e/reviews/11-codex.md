## A repeated replacement lets a superseded fetch overwrite the current atlas
- where: packages/font/src/registerFont.ts:205 (fetchVariant)
- scenario: Start atlas A, replace it with B while A is fetching, then replace B with A again. If the latest A lands first and the original A lands later, both pass the URL check. The old response replaces the current atlas and closes its bitmap. If the original A fails before the latest A lands, it instead releases the current claim and the latest A can resolve without installing its atlas.
- evidence: read
- severity: medium
- fix: packages/font/src/heldFontUrls.ts
- size: design
- cause: URL equality substitutes for load identity
- confidence: sure

## A failed atlas notifies synchronous listeners before clearing the pending variant
- where: packages/font/src/registerFont.ts:221 (fetchVariant)
- scenario: Register an eager atlas that returns 404 and resolve its variant inside a glyph-ready listener. The failure notification comes while the failed variant still appears in variantKeysOf, so resolution returns a pending miss instead of the available default. A listener that caches this answer against faceGeneration can keep using the miss after loadVariant removes the failed key, since that cleanup emits no further notification.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: notification precedes load settlement
- confidence: sure

## Warming a variant waits on outlines that the renderer would skip
- where: packages/font/src/warmFonts.ts:61 (variantLoads)
- scenario: Keep an exact baked atlas registered and register a lazy outline source for the same variant. Rendering that variant immediately uses the exact atlas. Warming it starts the outline download and waits for it, so a stalled outline source can stall an export whose text already has all the resources it uses. The same unnecessary wait occurs when a near atlas variant or explicit canvas enrollment wins.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline load starts before higher-priority tiers are checked
- confidence: sure

## Substitution tells callers to register a family whose outlines already failed
- where: packages/font/src/resolveFontVariant.ts:113 (missResolveResult)
- scenario: Register an outline-only family whose font URL returns 404 and set a usable atlas as the default. Once the outline fails, resolving that family substitutes successfully but claims the requested family was never registered and recommends registering an atlas. The actionable cause is the failed outline source.
- evidence: read
- severity: low
- fix: packages/font/src/registerFontWarnings.ts
- size: function
- cause: substitution diagnostic checks only atlas registration
- confidence: sure

## A duplicate registration resolves before its replacement finishes
- where: packages/font/src/registerFont.ts:134 (registerFont)
- scenario: After atlas A loads, start replacing it with B and then call registerFont again with B's URLs. The duplicate resolves immediately because A is still in the registry. A caller awaiting the duplicate can render A and cannot observe B's eventual rejection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: landed entry checked before the current load
- confidence: sure

## Starting an eager atlas load leaves cached fallback metrics current
- where: packages/font/src/registerFont.ts:135 (registerFont)
- scenario: Lay out a label in a missing family so it caches the default family's metrics. Start eager registration of that label's exact face and render again before the fetch finishes. Fresh resolution sees a pending face and yields no metrics, while a layout keyed by faceGeneration can retain the default's metrics until the load settles. Lazy registration already advances the generation when it makes the same transition.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eager registration skips pending-state invalidation
- confidence: sure

## Warming can finish before the currently registered atlas loads
- where: packages/font/src/warmFonts.ts:86 (pickedLoad)
- scenario: Start warming a lazily declared exact atlas A, replace A with B during that load, and let A finish before B. The preload waits only for A's promise, which fulfills even though its result is discarded. The immediate synchronous export still sees B pending and draws no text. Family-name warming also captures a snapshot of the old promises.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: waits on a load snapshot rather than the current variant
- confidence: sure

## An invalid warm request can abandon an earlier rejecting preload
- where: packages/font/src/warmFonts.ts:48 (warmFonts)
- scenario: Warm an outline variant with a lazy far atlas and no usable default, then list an unregistered family name in the same call. Catch the returned unregistered-family error. If the outline fails and the subsequent far atlas fetch also fails, the earlier outline-then-atlas promise rejects without a handler because the early return skipped Promise.all, even if the caller also caught the lazy registration promise.
- evidence: read
- severity: low
- fix:
- size: function
- cause: early return abandons accumulated promises
- confidence: sure

## Clearing the atlas registry leaves decoded bitmaps open
- where: packages/font/src/registerFont.ts:64 (_resetFontRegistryForTests)
- scenario: A browser test registers a real atlas and holds its entry through the public registry or texture cache, then resets the font registry. The still-referenced bitmap keeps its decoded backing storage since reset removes the entry without closing it, unlike the normal replacement path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reset clears references without disposing the atlas
- confidence: sure

## Fallback warnings retain every distinct missing family and weight indefinitely
- where: packages/font/src/registerFontWarnings.ts:13 (warnMissingFamilyOnce)
- scenario: A long-lived editor repeatedly lays out imported documents with different unavailable family names or font weights against the same usable default. Each distinct request leaves a permanent key in the process-wide warning set after its document is closed. The other three diagnostics share the same unlimited set.
- evidence: read
- severity: low
- fix: packages/font/src/fallback.ts
- size: function
- cause: unbounded warning deduplication
- confidence: sure

## The CPU coverage test misses area samples after anisotropic rotation
- where: packages/font/src/textSdf.ts:55 (glyphNeedsArea)
- scenario: Use a scaled and 45-degree-rotated glyph whose field spans 0.30 and 0.05 units per pixel along its two transformed axes. The CPU average is 0.175, below the 0.18 staging threshold, so it leaves the quad unexpanded. The shader averages the two screen derivative lengths, about 0.215 each, and takes area taps when the area-capable shader is active. Without the margin this clips taps that should have contributed around the quad boundary.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/text.ts, packages/renderer/src/draw/textLayer.ts, packages/renderer/src/shaders/glyphLayer.ts, packages/renderer/src/gpu/webgpu/wgsl/glyphLayer.ts
- size: function
- cause: axis-length average underestimates screen derivatives
- confidence: sure

## At extreme minification the area shader counts zero field values as ink
- where: packages/font/src/textSdf.ts:63 (glyphCoverageGlsl area taps)
- scenario: Zoom out until fieldPerPx is 8 for a normal glyph. The area ramp has band 2 and lo -0.5, so a tap entirely in a saturated exterior texel with value zero contributes 0.25 coverage if it is inside the cell. Small text can consequently pick up faint rectangular ink in the empty portions of its atlas cells.
- evidence: read
- severity: low
- fix: packages/font/src/textSdfWgsl.ts
- size: function
- cause: coverage ramp crosses the saturated exterior value
- confidence: sure

## A discarded atlas request can block substitution after its replacement fails
- where: packages/font/src/registerFont.ts:276 (atlasPending)
- scenario: Start loading A for a family with no landed atlas, then replace its URLs with B. If B fails while A's response stalls, A remains in the family pending set even though it lost its URL claim and can never supply a face. Resolution stays blank instead of substituting an available default until the discarded request settles.
- evidence: read
- severity: medium
- fix: packages/font/src/resolveFontVariant.ts, packages/font/src/warmFonts.ts
- size: function
- cause: superseded requests count as renderable pending work
- confidence: sure

## Changing to a different unusable default suppresses its diagnostic
- where: packages/font/src/registerFontWarnings.ts:56 (warnUnusableDefaultOnce)
- scenario: Resolve missing text against an unregistered default and receive the warning. Change the default to a different family whose outlines failed to load. Resolving the same text remains invisible, but the warning for the new failure is suppressed by the key claimed for the old default. The generic no-metrics warning also skips the request because that key is still claimed.
- evidence: read
- severity: low
- fix: packages/font/src/glyphWarnings.ts, packages/font/src/fallback.ts
- size: function
- cause: deduplication omits the effective default
- confidence: sure

## Missing-glyph advice can name a canvas family that escalation never tries
- where: packages/font/src/resolveGlyph.ts:77 (resolveGlyph)
- scenario: Resolve text in an unavailable family to a default atlas that lacks an em dash, with a rasterizer that returns no glyph for the requested family. Escalation tries canvas only under the requested name, but the diagnostic recommends registering the default family with registerCanvasFont. Another resolve still tries canvas under the requested name, even after the caller follows that advice.
- evidence: read
- severity: low
- fix: packages/font/src/glyphWarnings.ts
- size: function
- cause: diagnostic conflates the atlas family with the canvas request
- confidence: sure

## Targeted property-test overwrites can corrupt adjacent tables
- where: packages/font/src/pbt.fixture.ts:83 (mutate)
- scenario: A kerning property test targets the kern table's exact byte range. Put a four-byte word or a zero run at the last byte of that range. The overwrite is bounded by the entire file, so it spills past kern and can mutate the next table. The test may then exercise a failure in that other table instead of the intended kerning parser.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overwrite bounds ignore the selected range end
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

<!-- done: 16 findings, files read: 17 -->
