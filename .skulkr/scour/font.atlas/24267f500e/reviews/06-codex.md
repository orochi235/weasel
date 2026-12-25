## BMFont parser accepts a missing line height
- where: packages/font/src/FontAtlas.ts:104 (parseBmFont)
- scenario: An atlas JSON with all the checked dimensions and base but no common.lineHeight parses successfully and exposes undefined as a number. The parser's validation should reject the missing required metric.
- evidence: read
- severity: low
- size: line
- cause: unchecked required metric
- confidence: sure

## CSS comments become part of family names
- where: packages/font/src/cssFamily.ts:47 (familyEntries)
- scenario: A CSS list such as Arial /* fallback below */, sans-serif serializes the first entry as "Arial /* fallback below */", selecting a different family. A comma within a comment can even create an extra entry.
- evidence: read
- severity: low
- size: function
- cause: scanner treats comments as family text
- confidence: sure

## Released outline registrations leave private FontFaces installed
- where: packages/font/src/domFace.ts:61 (privateFamily)
- scenario: Register an outline, open its text editor so the private face is added to document.fonts, close the editor, and release the registration. Cleanup only runs during a later DOM lookup for that resolution target. A document that is closed and never revisited keeps its private face and registration in memory. After substitution, a lookup for the old family can also clean only the substitute.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/outlineRegistry.ts
- size: design
- cause: DOM cleanup tied to lookup instead of registration retirement
- confidence: sure

## A starved sharp emoji retry can suppress recovery of base glyphs
- where: packages/font/src/dynamic/bakeQueue.ts:114 (retryStarved)
- scenario: A scene overfills its sharp emoji pages. After a retry-driven sharp reclaim, a sharp job that finds no room sets the global retry state to blocked. Previously starved base glyphs on settled field or color pages then cannot retry, even when removing text makes the remaining base glyphs fit and no new glyph measurements occur.
- evidence: read
- severity: medium
- size: function
- cause: shared retry state across independently reclaimed pages
- confidence: sure

## Automatic font enrollment retains every family after face eviction
- where: packages/font/src/dynamic/dynamicAtlas.ts:181 (autoEnrollCanvasFont)
- scenario: Under canvas fallback, a font picker that previews successive user-entered family names adds each to both enrollment sets, including names the browser rendered through a fallback font. Evicting old measured faces leaves all their names enrolled. Memory and the font menu grow with every distinct input across documents.
- evidence: read
- severity: medium
- size: design
- cause: uncapped enrollment metadata independent of face eviction
- confidence: sure

## A document with more than 256 active canvas faces can invalidate every layout pass
- where: packages/font/src/dynamic/dynamicAtlas.ts:331 (dropOldestFace)
- scenario: A document laid out in stable order uses 257 distinct canvas faces, for example a font catalog with separately styled previews. Every face lookup misses on the next traversal because the previous traversal evicted its first face and each subsequent lookup evicts the next. Each eviction schedules another glyph-ready notification, so a renderer that relays out on that signal can keep redrawing a static document.
- evidence: read
- severity: medium
- size: design
- cause: face eviction schedules unconditional layout invalidation
- confidence: likely

## Raw CSS escapes are interpreted differently by canvas and font refresh
- where: packages/font/src/cssFamily.ts:15 (cssFamilyName)
- scenario: A family list containing the single CSS identifier `My\\ Font` denotes My Font. The parser decodes it to My Font for load matching, but the canvas shorthand builder quotes and escapes the original backslash, so it measures a different family and can keep doing so after My Font loads.
- evidence: read
- severity: low
- size: function
- cause: single-family serialization bypasses CSS parsing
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
