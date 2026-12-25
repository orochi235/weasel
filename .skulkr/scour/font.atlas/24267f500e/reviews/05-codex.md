## CSS family parsing collapses non-ASCII spaces inside font names
- where: packages/font/src/cssFamily.ts:76 (familyOf)
- scenario: An unquoted CSS family name containing a nonbreaking space, such as A B, is a single CSS identifier. Parsing or serializing it changes the name to A B, causing lookup or rendering to select a different face.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JavaScript whitespace class used for CSS tokenization
- confidence: sure

## CSS hex escapes swallow the separator between family-name words
- where: packages/font/src/cssFamily.ts:76 (familyOf)
- scenario: The valid CSS entry \41  B uses one space to terminate the escape for A and another to separate the words A and B. Collapsing the spaces before decoding leaves only the escape terminator, so lookup and serialization use AB instead of A B.
- evidence: read
- severity: low
- fix:
- size: function
- cause: whitespace normalization before escape tokenization
- confidence: sure

## CSS comments become part of serialized family names
- where: packages/font/src/cssFamily.ts:47 (familyEntries)
- scenario: In `Arial /* preferred */, sans-serif`, the comment contributes no font-name characters in CSS. Serialization instead emits `"Arial /* preferred */", sans-serif`, which loses Arial.
- evidence: read
- severity: low
- fix:
- size: function
- cause: family scanner has no comment handling
- confidence: sure

## Exact metrics lookup can report metrics from a face that layout did not select
- where: packages/font/src/atlasState.ts:73 (faceMetricsFor)
- scenario: Register a legacy exact atlas without a faceMetrics block and an outline for the same variant. Layout can resolve the exact atlas with no decoration metrics, but faceMetricsFor falls through to the outline and can start its load, despite the documented atlas-first face selection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback on missing metrics instead of missing face
- confidence: sure

## Unregistering an outline can leave its private face in the document indefinitely
- where: packages/font/src/domFace.ts:61 (privateFamily)
- scenario: Register an outline from bytes, let the private DOM face load, then release the registration and remove the text that used it. The byte listener already added the FontFace, and cleanup only runs on another DOM family lookup resolving to that target. Opening and closing documents with different custom fonts can retain their old FontFaces and registrations.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/outlineRegistry.ts
- size: design
- cause: DOM cleanup is tied to lookup instead of outline retirement
- confidence: sure

## Demand rasterization can leave a newly visible glyph missing until another redraw
- where: packages/font/src/dynamic/bakeQueue.ts:233 (resetBakeBudget)
- scenario: After a full atlas empties, refill it with a working set larger than it can hold. Replace the visible text with a small string containing one cached starved glyph and no new glyphs. Its retry can still be gated by the unsettled room on that render, and the settled transition on a later frame does not request a redraw. A renderer invalidated only by changes or glyph events can leave the glyph missing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retry eligibility requires a future render without scheduling one
- confidence: likely

## DOM text ignores a canvas-sourced substitute family
- where: packages/font/src/domFace.ts:65 (privateFamily)
- scenario: Explicitly enroll Georgia as a canvas font, set it as the default under the substitute policy, and edit text whose requested family is unavailable. The canvas resolves to Georgia. The DOM helper sees source canvas and returns the original unavailable family, so the browser uses its own fallback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canvas-tier shortcut discards the resolved family
- confidence: sure

## Auto-enrolled family names accumulate after their dynamic faces are evicted
- where: packages/font/src/dynamic/dynamicAtlas.ts:181 (autoEnrollCanvasFont)
- scenario: Under the canvas policy, preview many distinct family strings over the life of an editor, for example by editing a font field or opening documents. The 256-face cap evicts old measured faces but their strings stay in both enrollment sets indefinitely, and the picker continues to enumerate all of them when the canvas policy is active.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: auto-enrollment metadata has no lifetime bound
- confidence: sure

## A loaded font with repeated spaces in its name leaves stale canvas glyphs
- where: packages/font/src/dynamic/dynamicAtlas.ts:369 (refreshFamilies)
- scenario: Register a dynamically served family named `Studio  Sans` with two spaces and render while its web font loads. The canvas shorthand quotes the name and preserves both spaces. The loading event or explicit refreshCanvasFont call supplies that name, but the matcher parses the stored single name as unquoted CSS and collapses the spaces. Advances and glyphs remain from the fallback face.
- evidence: read
- severity: low
- fix:
- size: line
- cause: refresh parses a different family spelling from rasterization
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
<!-- done: 9 findings, files read: 11 -->
