## Removing the last outline can leave its private FontFace in document.fonts
- where: packages/font/src/domFace.ts:66 (privateFamily)
- scenario: Open DOM text for an outline-only family under the canvas fallback policy, then remove its outline registration and ask for CSS again. Resolution now returns canvas and exits before dropUnregistered, leaving the previously loaded private face and its registration retained. Cleanup should also run when the family changes tier.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: cleanup gated on current resolution
- confidence: sure

## Escaped whitespace in a CSS family name is collapsed
- where: packages/font/src/cssFamily.ts:75 (familyOf)
- scenario: Parse or serialize the valid unquoted CSS family `Acme\  Sans` with an escaped space followed by a token separator. CSS denotes a name with two spaces, but collapsing whitespace before unescaping reduces it to one, so the serialized stack and load matching identify a different family.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: whitespace normalization ignores escapes
- confidence: sure

## Removing text cannot unblock a glyph starved by the previous text
- where: packages/font/src/dynamic/bakeQueue.ts:116 (retryStarved)
- scenario: Display enough distinct glyphs to overflow the field pages and keep the same text through the retry that sets starvedRetry to blocked. Then delete the text using the successfully baked glyphs, leaving just a previously starved glyph. It stays invisible because it is cached and retries are blocked, and deleting text measures no new glyph to clear the block. The remaining glyph should become drawable after the working set shrinks.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/dynamicAtlas.ts
- size: design
- cause: new measurements stand in for working-set changes
- confidence: sure

## Automatic enrollment retains every font name typed over the session
- where: packages/font/src/dynamic/dynamicAtlas.ts:181 (autoEnrollCanvasFont)
- scenario: Under the canvas fallback policy, resolve successive family strings from a live font-family input. Face eviction caps the measured face cache, but every distinct string remains in both enrollment sets and appears in listCanvasFonts. Switching policies only hides these entries. Automatic enrollment needs a lifetime or bound independent of explicit registration.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: automatic enrollment outlives bounded face cache
- confidence: sure

## Refreshing a registered CSS font stack by its name leaves stale glyphs
- where: packages/font/src/dynamic/dynamicAtlas.ts:361 (refreshCanvasFont)
- scenario: Register and draw `"Inter", sans-serif` before a preloaded Inter face is added to document.fonts. Call refreshCanvasFont with the same family string used for registration. The refresh checks each parsed member against the entire argument, matches neither, and retains fallback glyphs. Refreshing the registered name should invalidate that cached face.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registered stack compared only against individual family names
- confidence: sure

## DOM editing uses the missing family when canvas substitutes a registered canvas font
- where: packages/font/src/domFace.ts:102 (cssFontFamily)
- scenario: Register Arial as a canvas font and set it as the substitute default. Request DOM styling for an unavailable family. Canvas resolves the run to Arial, while privateFamily returns null for the canvas tier and cssFontFamily writes the unavailable name. The browser can then use its default serif instead of the Arial used for layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canvas resolution target discarded
- confidence: sure

## Exact metrics lookup can return outline metrics for a run served by a baked atlas
- where: packages/font/src/atlasState.ts:78 (faceMetricsFor)
- scenario: Register an older baked atlas without the optional faceMetrics block and a matching outline file, as DOM editing encourages. The exact metrics lookup returns the outline's decoration metrics once loaded, while resolving the same exact variant picks the atlas and faceMetricsOf returns undefined. The documented atlas precedence requires the exact lookup to return the atlas's metrics state even when that block is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback tests optional metrics instead of face presence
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
