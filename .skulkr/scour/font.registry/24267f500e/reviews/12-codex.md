## An eager replacement of a lazy registration leaves it unfetched
- where: packages/font/src/registerFont.ts:155 (replaceVariant)
- scenario: Register a variant with `{ lazy: true }`, then replace its URLs with `{ replace: true }` and await the second call before mounting the first text. The replacement only edits the declaration and returns its still-pending promise. The eager call should fetch immediately and settle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement dispatch bypasses the requested loading mode
- confidence: sure

## Re-registering the URLs of a pending replacement resolves before the replacement lands
- where: packages/font/src/registerFont.ts:134 (registerFont)
- scenario: Load atlas A, start replacing it with B, and call registerFont again with B's URLs while B is fetching. The second call resolves immediately because A is still in the registry. Awaiting it still leaves A drawable, and the second caller will miss a B fetch error. Both calls for B should wait for B.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: landed-entry check precedes joining the current load
- confidence: sure

## Switching atlas URLs from A to B and back lets a superseded A fetch win
- where: packages/font/src/registerFont.ts:203 (fetchVariant)
- scenario: Start loading A, replace it with B, then replace B with A before any fetch finishes. If the oldest A fails while the newest A is still fetching, it releases the newest claim and the new response is discarded. If the oldest A succeeds after the newest A lands, it publishes its older response and closes the newest bitmap. Only the latest registration should be allowed to mutate the variant's ownership or published atlas.
- evidence: read
- severity: medium
- fix: packages/font/src/heldFontUrls.ts
- size: design
- cause: fetch ownership is checked by URL equality without a registration identity
- confidence: sure

## Synchronous glyph-ready listeners still see a failed atlas as pending
- where: packages/font/src/registerFont.ts:221 (fetchVariant)
- scenario: With no landed atlas for a requested family and a loaded default, subscribe to glyph readiness and resolve the requested variant inside the callback. When its fetch fails, the callback still sees its key in loads and gets a pending miss. The rejection handler removes the key and records the failure after the callback, with no further notification to let that listener draw the fallback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failure notification precedes publishing the failure and removing the load
- confidence: sure

## Variant warming starts outlines even when resolution has already picked an atlas or canvas face
- where: packages/font/src/warmFonts.ts:61 (variantLoads)
- scenario: Register a baked atlas and a URL-backed outline for the same weight and style, then warm that exact FontRequest. The call starts and awaits the outline's fetch even though resolution serves the atlas immediately. A slow or stalled outline makes an export wait for a face it will never draw. The same eager outline load happens before the explicit canvas check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline loading starts before the higher-priority tier checks
- confidence: sure

## Variant warming can reject a replacement even while the selected atlas is usable
- where: packages/font/src/warmFonts.ts:84 (pickedLoad)
- scenario: Load Brand 400 normal, start replacing it, and warm a request for Brand 500 normal. The chain selects 400 and resolution serves its existing bitmap, but warmFonts waits on the replacement and rejects if it fails. A 400 request against the same state resolves immediately. Both requests can already draw their selected atlas.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the nonexact path waits on a load without checking whether its selected variant has landed
- confidence: sure

## A superseded atlas fetch can keep a family pending after its replacement fails
- where: packages/font/src/registerFont.ts:275 (atlasPending)
- scenario: Start A for a family with no landed atlas, replace it with B, and let B fail while A is still stalled. A no longer owns the URL claim and cannot publish, but its token keeps atlasPending true. Text for that family stays blank instead of substituting the already loaded default until the obsolete A settles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: superseded fetches continue to count as viable pending registrations
- confidence: sure

## A mixed warm request can leave a background load rejection unhandled
- where: packages/font/src/warmFonts.ts:48 (warmFonts)
- scenario: Warm a FontRequest whose outline will fail and whose far atlas will subsequently fail, followed by an unregistered family string. Even if the caller catches warmFonts and separately handles the lazy registration promise, the early return skips Promise.all on the already queued outline continuation. That continuation rejects independently with the atlas error and has no handler.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validation returns early after creating rejectable continuations
- confidence: sure

## Substitution warnings misdiagnose an outline-only registration as an unregistered family
- where: packages/font/src/resolveFontVariant.ts:113 (missResolveResult)
- scenario: Register Brand outlines for normal 400, use a baked Default as the configured fallback, and resolve Brand italic 700. Brand is known but lacks a covering variant. The substitution warning says Brand is unregistered because its registration check only sees registerFont, sending the user toward registering the family again.
- evidence: read
- severity: low
- fix: packages/font/src/registerFontWarnings.ts
- size: function
- cause: atlas membership is used to describe registration across all tiers
- confidence: sure

## Rotated, stretched text can skip the area coverage its shader requires
- where: packages/font/src/textSdf.ts:52 (glyphNeedsArea)
- scenario: Draw a glyph with 0.30 and 0.045 field units per screen pixel along its local axes, then rotate it 45 degrees. The CPU averages those rates to 0.1725 and says area coverage is unnecessary, but the shader's two screen derivatives each have a field-space length of roughly 0.2145, above the 0.2 area threshold. The point-only batch loses the taps and the quad growth the area path needs.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/text.ts, packages/renderer/src/draw/textLayer.ts, packages/renderer/src/shaders/glyphLayer.ts
- size: function
- cause: independent local-axis rates underestimate the screen derivative norm
- confidence: sure

## Test reset leaves decoded atlas bitmaps open
- where: packages/font/src/registerFont.ts:63 (_resetFontRegistryForTests)
- scenario: A browser test loads an atlas with a real ImageBitmap and resets the registry during teardown. The reset drops the entry without closing its bitmap. Repeated registrations and resets can retain decoded image resources until garbage collection, unlike the explicit cleanup when one registration replaces another.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clearing the registry skips bitmap disposal
- confidence: sure

## Font fuzzing silently narrows a four-byte overwrite at the end of the input
- where: packages/font/src/pbt.fixture.ts:85 (mutate)
- scenario: Apply the generated word value 0x10000 with two or three bytes remaining in the file. There is no room for the documented four-byte edit, but the fallback branch writes two zero bytes instead. This exercises a different mutation from the one the property generated and gives a misleading shrunk case.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the space check selects the word width along with the value
- confidence: sure

## Starting an eager atlas load leaves cached fallback metrics valid until the fetch settles
- where: packages/font/src/registerFont.ts:135 (registerFont)
- scenario: Lay out Brand text while Brand is unregistered and a default is loaded, then start a slow eager registration for Brand. A fresh font resolution now returns a pending miss, but an existing text layout cache at the same face generation continues to use the fallback. Starting the registration should invalidate the old answer, as declaring the same face lazily already does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eager registration changes the variant candidates without advancing face generation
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

<!-- done: 13 findings, files read: 17 -->
