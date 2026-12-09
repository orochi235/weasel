## Duplicate registration resolves before replacement is usable
- where: packages/font/src/registerFont.ts:134 (registerFont)
- scenario: With atlas A landed, start replacing it with B, then register B again while it is fetching. The duplicate resolves immediately against A and never receives B's failure, although the call promises readiness for B and duplicate loads normally share their outcome.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: landed entry checked before active load
- confidence: sure

## Switching atlas URLs back lets a superseded fetch overwrite the latest registration
- where: packages/font/src/registerFont.ts:205 (fetchVariant)
- scenario: Start a slow load of A, replace it with B, then request A again with replace enabled. If the newest A lands before the original A, the original still passes the URL check and can install older metrics and close the newest bitmap. A superseded failure can likewise release the active claim before the newest A lands.
- evidence: read
- severity: medium
- fix: packages/font/src/heldFontUrls.ts
- size: function
- cause: URL equality used as load identity
- confidence: sure

## Atlas failure redraw fires while the failed variant still appears to be loading
- where: packages/font/src/registerFont.ts:221 (fetchVariant)
- scenario: A glyph-ready subscriber resolves a lazily loaded face that just failed. The notification runs before loadVariant's rejection handler removes the variant and records the error, so the subscriber still sees a pending miss. No later signal invalidates that result after fallback becomes available.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: readiness emitted before failure is published
- confidence: sure

## Region-targeted font mutations overwrite adjacent tables
- where: packages/font/src/pbt.fixture.ts:78 (mutate)
- scenario: Aim a zero run or word edit at the last byte of a GPOS table followed by another table. The write is bounded by the entire buffer and crosses the requested end, so a property targeting one table can corrupt an unrelated table.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutation width bounded by file instead of region
- confidence: sure

## Warming one variant waits for an outline that rendering would bypass
- where: packages/font/src/warmFonts.ts:61 (variantLoads)
- scenario: The requested Inter regular atlas is already usable, but a registered Inter regular outline has a slow or unresolved byte source. Warming the variant starts and waits for those bytes even though resolution returns the atlas immediately. The same occurs when the within-family chain or explicit canvas tier serves the request.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline load started before higher-priority tiers are checked
- confidence: sure

## A bad family name can leave a variant warm-up rejection unhandled
- where: packages/font/src/warmFonts.ts:48 (warmFonts)
- scenario: Warm a variant with a loading outline and a lazy far-match atlas, followed by an unknown family name. The returned promise rejects for the unknown name before attaching handlers to the collected work. If the outline fails and the far atlas then fails, the outline continuation rejects without a handler even when the caller catches the error from warmFonts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early rejection bypasses aggregation of started promises
- confidence: sure

## Failed outline families are reported as never registered when substituted
- where: packages/font/src/resolveFontVariant.ts:113 (missResolveResult)
- scenario: Register an outline-only Brand face with a URL that fails, set a working default, and resolve Brand. The substitution warning says Brand is unregistered and asks for registerFont, although the family is registered through outlines and correcting its byte source can restore it.
- evidence: read
- severity: low
- fix: packages/font/src/registerFontWarnings.ts
- size: function
- cause: substitution diagnostic only checks atlas registration
- confidence: sure

## An unusable-default warning is suppressed after the default changes
- where: packages/font/src/registerFontWarnings.ts:56 (warnUnusableDefaultOnce)
- scenario: Set the default to a missing family and resolve text set in another missing family. Change the default to a second missing family and resolve the same text. The second configuration has a different family to fix, but the dedup key is identical and only the old configuration is diagnosed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: warning key omits fallback family
- confidence: sure

## Fallback warnings retain every missing font request for the process lifetime
- where: packages/font/src/registerFontWarnings.ts:13 (warnMissingFamilyOnce)
- scenario: An editor or server repeatedly opens documents with distinct unknown family names and substitutes a valid default. Each requested triple stays in the global warnedFallbacks set after its document closes, with no production eviction or clearing.
- evidence: read
- severity: low
- fix: packages/font/src/fallback.ts
- size: function
- cause: unbounded process-wide warning deduplication
- confidence: sure

## Adding the first eager atlas leaves cached fallback metrics current until the fetch finishes
- where: packages/font/src/registerFont.ts:135 (registerFont)
- scenario: Lay out an unknown family in the default's metrics, then start an eager registration for the requested family. A fresh resolution reports it pending, but cached layout keeps the stand-in metrics because eager registration does not signal the availability change at start. If the fetch hangs, the two answers diverge indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eager registration does not invalidate cached misses and substitutions
- confidence: sure

## Replacing a lazy declaration eagerly still leaves it dormant
- where: packages/font/src/registerFont.ts:157 (replaceVariant)
- scenario: Declare A with lazy enabled, then await registerFont with B's URLs and replace enabled without the lazy option. The replacement updates the declaration but never starts its load until something resolves that face, so a preload waiting before mounting text hangs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement path discards requested load mode
- confidence: sure

## Superseded fetches can keep an unusable family pending
- where: packages/font/src/registerFont.ts:276 (atlasPending)
- scenario: Register the first atlas for a family from a URL that stalls, replace it with a URL that fails, and resolve text while the old fetch still runs. The old fetch cannot land, but its token still keeps the family pending and prevents substitution indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending state counts superseded loads
- confidence: sure

## Area-coverage detection misses rotated text under anisotropic scaling
- where: packages/font/src/textSdf.ts:52 (glyphNeedsArea)
- scenario: Draw a nonuniformly scaled glyph and rotate it by 45 degrees, with field units per pixel along its local axes of 0.32 and 0.02. The CPU average is 0.17 and selects point coverage. Both screen derivatives have length about 0.227, so the area shader would blend in its four taps. This leaves small compressed strokes without the expected sampling.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/text.ts, packages/renderer/src/draw/textLayer.ts, packages/renderer/src/shaders/glyphLayer.ts, packages/renderer/src/gpu/webgpu/wgsl/glyphLayer.ts
- size: function
- cause: axis scale estimate undercounts screen-space derivative lengths
- confidence: sure

## Warming a usable atlas variant can wait on its replacement depending on the requested weight
- where: packages/font/src/warmFonts.ts:84 (pickedLoad)
- scenario: With Inter 400 landed and its replacement stalled, warming Inter 400 resolves immediately, but warming Inter 450 waits for the 400 replacement. Both requests already draw from the same landed atlas, and the API says a registered variant counts as loaded.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: chain picks do not check for a landed entry before waiting
- confidence: sure

## Resetting the font registry leaves decoded bitmap resources open
- where: packages/font/src/registerFont.ts:63 (_resetFontRegistryForTests)
- scenario: A browser test repeatedly registers real atlas bitmaps and resets the registry. Replacement explicitly closes discarded bitmaps, but reset drops its references without closing them, leaving decoded resources to eventual garbage collection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reset clears entries without disposing their bitmaps
- confidence: sure

## Font atlas keys can overwrite registered image textures
- where: packages/font/src/textureCacheKey.ts:10 (textureCacheKey)
- scenario: Draw an image with the registered ID Inter|400|normal and glyphs from Inter regular on the same renderer. Both use the same GLTextureCache entry, whose uploads rewrite the same GPU texture in place. The cache warns but a queued draw can sample the other asset's pixels.
- evidence: read
- severity: medium
- fix: packages/font/src/registerFont.ts, packages/renderer/src/cache/GLTextureCache.ts
- size: design
- cause: shared unnamespaced texture identity
- confidence: sure

## ResolveResult documents a requested identity for substituted outline and canvas faces
- where: packages/font/src/resolveResult.ts:21 (ResolveResult)
- scenario: Resolve Missing with an outline-only or explicitly enrolled canvas default. The result has a null entry and resolved.family names the default. A consumer relying on the documented null-entry rule to identify which family is displayed receives a different answer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: result documentation conflates atlas absence and resolution miss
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

<!-- done: 17 findings, files read: 17 -->
