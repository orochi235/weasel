## An eager registration leaves cached fallback metrics valid while the new face loads
- where: packages/font/src/registerFont.ts:134 (registerFont)
- scenario: Lay out text in an unregistered family under the substitute policy, then register that family eagerly. Starting the load leaves faceGeneration unchanged, so an existing layout can keep using the substitute while a fresh resolution of the same text reports a pending miss. Lazy registration invalidates the cached layout as soon as it starts counting as pending.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eager registration skips pending-state notification
- confidence: sure

## Failure notifications fire before resolution can see the failed atlas state
- where: packages/font/src/registerFont.ts:221 (fetchVariant)
- scenario: A glyph-ready subscriber synchronously remeasures text when an atlas fetch fails. The failed face is still among variantKeysOf and familyFailure is still unset, so the subscriber sees a pending face again. loadVariant clears the load and records its failure in the subsequent rejection reaction without another notification, leaving the subscriber with no signal to show the substitute or diagnose the failure.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: notification precedes promise-based registry cleanup
- confidence: sure

## Registering the same replacement twice can report readiness before it lands
- where: packages/font/src/registerFont.ts:133 (registerFont)
- scenario: Load atlas A, start a replacement with atlas B, then register B again using the same URLs. The second call resolves immediately because A still occupies the variant slot. Callers awaiting their B registration can render with A, and only the first caller sees B's eventual load failure.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: landed-face check precedes in-flight replacement lookup
- confidence: sure

## Returning to the same URLs lets an obsolete fetch overwrite a newer registration
- where: packages/font/src/registerFont.ts:205 (fetchVariant)
- scenario: Start loading A, replace it with B, and replace B with A again while the first A request is still running. If the first A fails before the second A lands, releaseFontUrls relinquishes the second A's claim. The latest registration can then resolve successfully while closing its freshly decoded bitmap and installing no face. A late success from the first A can likewise overwrite a newer success from the same URL.
- evidence: read
- severity: medium
- fix: packages/font/src/heldFontUrls.ts
- size: design
- cause: URL equality used as fetch identity
- confidence: sure

## Warming a drawable variant can wait for an outline load the renderer never uses
- where: packages/font/src/warmFonts.ts:61 (variantLoads)
- scenario: Register an atlas and an outline URL for the same face, then warm that variant for an export. The atlas already serves it, yet warming starts and waits for the outline download. A stalled outline request blocks the export even though rendering can already draw the requested text. The same extra wait occurs for a near atlas pick or a usable explicit canvas face.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline loading starts before higher-priority tiers are checked
- confidence: sure

## An early warmFonts error can leave a previous variant's rejection unhandled
- where: packages/font/src/warmFonts.ts:48 (warmFonts)
- scenario: Warm a variant with a lazy outline that later fails over to a failing lazy atlas, followed by an unknown family name. warmFonts rejects for the unknown family before attaching Promise.all to the pending work. The outline-to-atlas promise then rejects independently, even when the caller handles both the returned warmFonts rejection and the original lazy registration rejection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: started promise chains abandoned on early validation failure
- confidence: sure

## Reusing a missing family after changing defaults can suppress a new failure diagnostic
- where: packages/font/src/registerFontWarnings.ts:56 (warnUnusableDefaultOnce)
- scenario: Request missing family X with an unavailable default A, then change the default to B, which has a failed outline load. Resolving X again suppresses the warning for B, even though the previous message named A and gave a different remedy.
- evidence: read
- severity: low
- fix:
- size: line
- cause: warning key omits the default family and failure reason
- confidence: sure

## A failed outline is reported as an unregistered family when substitution succeeds
- where: packages/font/src/resolveFontVariant.ts:113 (missResolveResult)
- scenario: Register outline bytes for the requested family, let parsing fail, and resolve it with a usable substitute. The warning says the requested family is unregistered and tells the caller to register a baked atlas, while the actual failure is in the existing outline registration.
- evidence: read
- severity: low
- fix: packages/font/src/registerFontWarnings.ts
- size: function
- cause: substitution diagnostic checks atlas registration only
- confidence: sure

## Warmup can finish while the selected atlas's replacement is still pending
- where: packages/font/src/warmFonts.ts:84 (pickedLoad)
- scenario: Start warming a lazy atlas variant, replace its URLs while the first fetch is running, and let the original fetch finish first. The superseded fetch resolves after discarding its bitmap. warmFonts resolves with it, so the following synchronous export finds no usable face while the replacement is still loading.
- evidence: read
- severity: medium
- fix: packages/font/src/registerFont.ts
- size: function
- cause: warmup awaits a superseded fetch without rechecking readiness
- confidence: sure

## Resetting the atlas registry leaves previously cached layouts valid
- where: packages/font/src/registerFont.ts:63 (_resetFontRegistryForTests)
- scenario: Measure text with a registered atlas, reset the atlas registry, then measure the same text with the existing layout cache. The reset removes the face without changing faceGeneration. The cached measurement can still use the removed face, whereas a fresh layout resolves the text again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: registry teardown omits face-cache invalidation
- confidence: sure

## Atlas reset drops decoded bitmaps without closing them
- where: packages/font/src/registerFont.ts:64 (_resetFontRegistryForTests)
- scenario: In a browser test, load a real atlas and retain its FontEntry for an assertion, then reset the registry. The bitmap still owns its decoded image even though the registration is gone. The replacement path explicitly closes discarded bitmaps, and reset leaves those resources open until their owners release them or they are collected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: registry teardown omits bitmap disposal
- confidence: sure

## Shearing can select the point shader even where the area shader would take extra samples
- where: packages/font/src/textSdf.ts:52 (glyphNeedsArea)
- scenario: Draw small text with equally long transformed texture axes meeting at 45 degrees, with each forward-axis ratio at 0.17 field units per pixel and the first axis horizontal. The CPU check returns false at 0.17, but the inverse UV derivatives used in the shader give about 0.232, inside the area coverage band. A batch that selects its point shader from this check loses the small-text coverage correction under shear.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/text.ts, packages/renderer/src/draw/textLayer.ts
- size: function
- cause: forward axis lengths omit shear from the inverse UV derivatives
- confidence: sure

## ResolveResult tells canvas and outline consumers to look up a baked atlas that can be absent
- where: packages/font/src/resolveResult.ts:15 (ResolveResult.resolved)
- scenario: Resolve a missing family with an outline-only default. The result has entry null and resolved.family set to the default. Following the documented guarantee that getAtlasFont hits for the triple returns null, and the documented claim that a null entry preserves the request also fails. Consumers must distinguish outline, canvas, atlas and miss results.
- evidence: read
- severity: low
- fix:
- size: line
- cause: atlas-only documentation predates the extra tiers and substitution
- confidence: sure

## resolveGlyph can throw while reporting an invalid code point
- where: packages/font/src/resolveGlyph.ts:77 (resolveGlyph)
- scenario: With fallback policy none and no explicitly enrolled canvas font, pass a code point of -1 to resolveGlyph against an ordinary atlas. The atlas lookup and fallback miss, but the default warning path calls String.fromCodePoint(-1) and throws RangeError. The documented miss return is null, and the same input returns null with warnings disabled.
- evidence: read
- severity: low
- fix: packages/font/src/glyphWarnings.ts
- size: line
- cause: warning formats an unchecked numeric code point
- confidence: sure

## A stalled superseded atlas fetch can suppress fallback indefinitely
- where: packages/font/src/registerFont.ts:158 (replaceVariant)
- scenario: Start a fetch for the only atlas of a family, replace it with a different URL, and let the replacement fail while the original stalls. The original fetch can never install its atlas after the replacement fails, but its token keeps atlasPending true. Resolution keeps returning a pending miss instead of using an available default, and diagnostics stay suppressed until the obsolete network request settles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: superseded fetches remain eligible in the family's pending state
- confidence: sure

## Table-targeted property tests can overwrite bytes outside the selected table
- where: packages/font/src/pbt.fixture.ts:82 (mutate)
- scenario: Run a table-specific property with a zero mutation at the last byte of the selected table and length 64. mutate clips the write to the end of the file, so it can zero the next table as well. A two- or four-byte word overwrite has the same problem at the boundary. The test can then attribute a failure to the selected table even though the mutation corrupted a separate table.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overwrite limits use the file end instead of the region end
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
