## The BMFont parser accepts missing or nonnumeric line height
- where: packages/font/src/FontAtlas.ts:111 (parseBmFont)
- scenario: Register atlas JSON whose common block omits lineHeight or contains "38" as a string → registration accepts it and exposes it as a valid numeric BmFont metric instead of rejecting the malformed document.
- evidence: read
- severity: low
- fix: packages/font/src/FontAtlas.ts
- size: line
- cause: incomplete common-field validation
- confidence: sure

## CSS comments become part of registered family names
- where: packages/font/src/cssFamily.ts:70 (familyOf)
- scenario: Normalize the valid CSS list 'Inter /* primary */, sans-serif' → the first name becomes 'Inter /* primary */' and serialization quotes that entire name, so CSS can no longer match Inter.
- evidence: read
- severity: low
- fix: packages/font/src/cssFamily.ts
- size: function
- cause: tokenizer does not skip CSS comments
- confidence: sure

## DOM text ignores substitutes served through the canvas tier
- where: packages/font/src/domFace.ts:66 (privateFamily)
- scenario: Explicitly register Georgia as a canvas font and set it as the substitute for an unknown family → canvas draws Georgia, but the DOM helper exits early and styles the overlay with the unknown requested name, which the browser resolves to its default font.
- evidence: read
- severity: medium
- fix: packages/font/src/domFace.ts
- size: function
- cause: canvas branch discards the resolved family
- confidence: sure

## Unregistering outlines leaves their private DOM faces installed
- where: packages/font/src/domFace.ts:137 (dropUnregistered)
- scenario: Register an outline from bytes, then release it and never request that family again → the bytes listener has installed a face in document.fonts, but releasing the outline never removes it. Even asking for the old name can skip cleanup when it now resolves to a substitute or the canvas tier.
- evidence: read
- severity: medium
- fix: packages/font/src/domFace.ts, packages/font/src/outline/outlineRegistry.ts
- size: design
- cause: cleanup is tied to subsequent lookup of the resolved family
- confidence: sure

## DOM can select a variant the canvas did not resolve
- where: packages/font/src/domFace.ts:100 (cssFontFamily)
- scenario: Register a 400 atlas and outlines at 400 and 500, then request 600 → the canvas uses the 400 atlas with synthetic bold, while the private CSS family exposes the 500 outline and CSS weight matching prefers it to 400.
- evidence: read
- severity: medium
- fix: packages/font/src/domFace.ts, packages/text-dom/src/domRuns.ts, packages/text-dom/src/overlayStyle.ts
- size: design
- cause: CSS selection is based on available outlines instead of the resolved variant
- confidence: likely

## A released face can return glyphs whose atlas rectangles have been reused
- where: packages/font/src/dynamic/dynamicAtlas.ts:207 (unregisterCanvasFont)
- scenario: Retain the dynamic face returned by resolveFontVariant, release its canvas registration, and draw enough other text to recycle the pages → requesting a previously baked glyph on the retained face returns its old rectangle, which now points at cleared or unrelated pixels. Eviction through the face cap has the same lifetime problem.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/dynamicAtlas.ts
- size: design
- cause: retained face bypasses glyph invalidation once dropped from the face map
- confidence: sure

## Failed cluster lookups can grow a face cache without bound
- where: packages/font/src/dynamic/dynamicAtlas.ts:294 (requestCluster)
- scenario: Request distinct clusters a platform cannot draw as color glyphs, such as varying unsupported emoji sequences → every miss adds a null cache entry and consumes no atlas space, so the page budget never triggers reclamation for that workload.
- evidence: read
- severity: low
- fix: packages/font/src/dynamic/dynamicAtlas.ts
- size: function
- cause: uncapped negative cluster cache
- confidence: sure

## Cancelling glyph bakes leaves their page-clear timer armed
- where: packages/font/src/dynamic/bakeQueue.ts:173 (noRoom)
- scenario: A glyph for a transient family hits full pages and schedules reclamation, then the family is unregistered before the timer fires → the timer still wipes the active glyphs of other families even though the request requiring room has been dropped.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/bakeQueue.ts
- size: function
- cause: cancellation drops jobs but does not invalidate their scheduled reclaim
- confidence: sure

## Sharp emoji overflow can block retries for ordinary text
- where: packages/font/src/dynamic/bakeQueue.ts:116 (retryStarved)
- scenario: After a sharp-color retry empties the sharp set and overflows it again, shrink the ordinary text selection so its previously starved glyphs could fit, using only already measured characters → their retry is suppressed by the sharp set's blocked flag, so missing letters remain invisible.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/bakeQueue.ts
- size: function
- cause: independent page sets share the starvation retry state
- confidence: sure

## A bare family containing an apostrophe never refreshes its dynamic face
- where: packages/font/src/dynamic/dynamicAtlas.ts:369 (refreshFamilies)
- scenario: Rasterize a family named "Hoefler's Text" before its web font loads, then let the font load or call refreshCanvasFont with that name → rasterization quotes the name correctly, but refresh parses the apostrophe as the start of a quoted entry and gets no candidates. The face keeps fallback advances and glyphs.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/dynamicAtlas.ts, packages/font/src/cssFamily.ts
- size: function
- cause: a bare family is parsed as a CSS list during invalidation
- confidence: sure

## Automatic canvas enrollment grows past the dynamic face cap
- where: packages/font/src/dynamic/dynamicAtlas.ts:181 (autoEnrollCanvasFont)
- scenario: Resolve text while typing successive family names in a font field under the canvas policy → every transient name remains in both enrollment sets and the font menu indefinitely, even after the measured face is evicted. An editor that repeatedly imports documents with distinct font stacks accumulates the same state.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/dynamicAtlas.ts
- size: design
- cause: only measured faces have a retention limit
- confidence: sure

## Files read

packages/font/src/FontAtlas.ts
packages/font/src/atlasResult.ts
packages/font/src/atlasState.ts
packages/font/src/canvasFallback.ts
packages/font/src/cssFamily.ts
packages/font/src/defaultIgnorable.ts
packages/font/src/domFace.ts
packages/font/src/dynamic/bakeQueue.ts
packages/font/src/dynamic/distanceTransform.ts
packages/font/src/dynamic/dynamicAtlas.ts
packages/font/src/dynamic/dynamicPages.ts

<!-- done: 11 findings, files read: 11 -->
