## Unregistering an outline can leave its private face active in DOM text
- where: packages/font/src/domFace.ts:137 (dropUnregistered)
- scenario: Open an editor on an outline font, then unregister that outline while the editor still uses its private CSS family. The old FontFace remains in document.fonts. Even a later lookup skips cleanup if the family now resolves to canvas or to a different substitute. The DOM can keep drawing the removed face after canvas switches.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/outlineRegistry.ts
- size: design
- cause: cleanup depends on a later lookup resolving to the removed family
- confidence: sure

## BMFont parser accepts missing fields on its typed result
- where: packages/font/src/FontAtlas.ts:105 (parseBmFont)
- scenario: An atlas JSON omits common.lineHeight or info.face. Registration accepts it, and a consumer of the public parsed metrics reads undefined through a field declared as number or string.
- evidence: read
- severity: low
- fix: packages/font/src/FontAtlas.ts
- size: function
- cause: incomplete validation before returning typed metrics
- confidence: sure

## CSS family parsing removes the separator after a hex escape
- where: packages/font/src/cssFamily.ts:75 (familyOf)
- scenario: Parse the CSS family list `A\26  B, serif`. CSS consumes one space after the hex escape and keeps the second as the separator before B, naming A& B. The parser first collapses both spaces, so unescaping produces A&B and serialization quotes the wrong name.
- evidence: read
- severity: low
- fix: packages/font/src/cssFamily.ts
- size: function
- cause: whitespace normalization runs before escape tokenization
- confidence: sure

## A sharp-color capacity retry can prevent text glyphs from reclaiming their pages
- where: packages/font/src/dynamic/bakeQueue.ts:116 (retryStarved)
- scenario: After a full reclaim, a field glyph fails to fit during refill and is recorded as starved. Once queues settle, a starved sharp glyph triggers a sharp-only reclaim, then sharp refill overflows and sets the shared retry state to blocked. The field glyph cannot retry even though its own room has settled. If the visible text is then reduced to already-measured text containing that missing glyph, no fresh measure unblocks it.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/bakeQueue.ts
- size: function
- cause: sharp-only reclamation shares the field retry latch
- confidence: likely

## A late-loading family with an apostrophe never refreshes its cached canvas glyphs
- where: packages/font/src/dynamic/dynamicAtlas.ts:369 (refreshFamilies)
- scenario: Register and draw a canvas family named Hoefler's Text while its web font is loading. Canvas receives the properly quoted name through cssFamilyName. When the load completes, refreshFamilies parses the original raw name as CSS, treats the apostrophe as an opening quote, finds no family, and retains the fallback metrics and glyphs. Explicitly refreshing by that same raw name also skips the face.
- evidence: read
- severity: medium
- fix: packages/font/src/cssFamily.ts
- size: line
- cause: refresh parses a raw family using different rules from rasterization
- confidence: sure

## Evicted dynamic faces can keep returning rects for recycled texels
- where: packages/font/src/dynamic/dynamicAtlas.ts:331 (dropOldestFace)
- scenario: Keep the dynamicFace from a public resolution and request A. Resolve enough other family variants to evict it, then fill and reclaim the shared pages. The page-clear callback only visits faces still in the map. Calling requestGlyph(A) on the saved face returns its old page and rect, which now contain blank texels or another glyph. If A was pending at eviction, its cached record can instead stay at page -1 forever because its bake was dropped.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/bakeQueue.ts
- size: design
- cause: retained face handles outlive atlas invalidation membership
- confidence: sure

## Auto-enrolled family names grow independently of the face cache limit
- where: packages/font/src/dynamic/dynamicAtlas.ts:181 (autoEnrollCanvasFont)
- scenario: Under the canvas fallback policy, repeatedly render text with distinct unregistered family names, such as names entered in a font field. Old measured faces are evicted at 256, but every auto-enrolled name remains in both sets and listCanvasFonts keeps enumerating and sorting them for the lifetime of the module.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/dynamicAtlas.ts
- size: design
- cause: face eviction leaves auto-enrollment metadata unbounded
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

<!-- done: 7 findings, files read: 11 -->
