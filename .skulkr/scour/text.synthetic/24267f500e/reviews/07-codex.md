## Pending canvas fallback glyphs silently vanish from path conversion
- where: packages/text/src/textToPath.ts:146 (walkOutlines)
- scenario: Convert a string containing a character missing from an otherwise outline-capable font, such as an arrow in a subset, after the canvas bake budget is exhausted. The fallback glyph has ink but its record has page -1 and width 0 until the deferred bake lands. With no outline registered for the fallback, placedGlyphOutline returns null because hasGlyphQuad is false. Conversion succeeds with the arrow missing, then the same call throws no-outlines after baking. The deferred raster bake should not decide whether a vector conversion silently drops the character.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts
- size: function
- cause: missing-outline check uses readiness of the raster quad
- confidence: sure

## Path conversion gives decoration rules the glyph stroke
- where: packages/text/src/textToPath.ts:149 (walkOutlines)
- scenario: Convert filled, underlined text with a visible glyph stroke using textToPathsByPaint. The underline rectangle goes into the same path as the glyphs and takes the same stroke, so applying the returned paint outlines the underline and changes its weight. The renderer builds rules from fill alone. With stroke-only text, the conversion exports a stroked rule the renderer omits entirely.
- evidence: read
- severity: medium
- fix: packages/text/src/textClusters.ts, packages/text/src/glyphOutlines.ts
- size: function
- cause: glyph fill-and-stroke groups reused for fill-only rules
- confidence: sure

## First-line extraction requires outlines from later lines
- where: packages/text/src/textClusters.ts:103 (clustersOf)
- scenario: Ask for clusters from two styled runs, a first line with an outline-ready family followed after a newline by text using a canvas-only family. The shared preflight throws for the second line, so the caller cannot get the documented first line even though all of its glyphs have outlines. The same issue occurs while a later run's outline download is still pending.
- evidence: read
- severity: medium
- fix: packages/text/src/textToPath.ts
- size: function
- cause: all-run outline validation before selecting the first line
- confidence: sure

## Retrograde slots lose the part of a decoration they cross
- where: packages/text/src/textClusters.ts:141 (clustersOf)
- scenario: Use underlined text with a run of ordinary letters followed by a grapheme whose extra negative tracking takes the next pen back across part of the existing underline. Where a slot runs from x=20 back to x=15 and the line has a rule across 0..30, the slot gets no rule at all. If the path turns at this slot, a band on the next, forward slot follows a different segment. The contract says each slot receives the stretch it crosses and explicitly allows negative advances.
- evidence: read
- severity: low
- fix: packages/text-tools/src/node/textItems.ts
- size: function
- cause: interval clipping assumes positive advance
- confidence: sure

## Atlas bold geometry bevels sharp tips that the field keeps pointed
- where: packages/text/src/syntheticBold.ts:48 (emboldenGlyph)
- scenario: Grow an atlas glyph with an acute convex tip such as a stylized A or a narrow chevron with a 20-degree apex. The MSDF pseudo-distance edges meet in a point, but growRegion defaults to a miter limit of 4 and replaces a 20-degree tip's roughly 5.76-growth miter with a bevel. Both exported paths and large rendered outlines therefore clip the added tip relative to the sampled tier.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: generic default miter limit used for atlas edge reconstruction
- confidence: likely

## Warming outlines can finish before the substitute face loads
- where: packages/text/src/textToPath.ts:78 (facesOf)
- scenario: Under the substitute policy, name an unregistered family in a text node and configure a registered outline-only default whose parser is waiting for bytes. Resolving the requested family starts loading the default, but returns the requested family in the pending result. Both passes of loadTextOutlines await only that unregistered family and can resolve immediately. The next conversion reports no-outlines for the requested family, while the same conversion succeeds after the default's parser finishes.
- evidence: read
- severity: medium
- fix: packages/font/src/resolveFontVariant.ts
- size: function
- cause: pending fallback result hides the face whose load must be awaited
- confidence: sure

## A writable resolved style can overwrite the global defaults
- where: packages/text/src/textStyle.ts:227 (resolveTextStyle)
- scenario: Initialize a writable scratch style with resolveTextStyle(), then pass it as the output to resolveTextStyleInto with fontSize 28 and a custom family. The first call returned DEFAULT_TEXT_STYLE itself. The second call overwrites the shared defaults, so subsequent unrelated nodes that omit a style inherit those custom values. The two APIs expose the same writable type and the scratch object's use should affect only that resolution.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: mutable singleton returned through the default fast path
- confidence: sure

## The stroke documentation says small glyphs lose their requested stroke
- where: packages/text/src/textStyle.ts:208 (TextPaint.stroke)
- scenario: Give a 12px glyph a visible stroke, with outlines loaded and the outline threshold above 12px. The API comment predicts distance-field text with no stroke, but glyphOutlineD explicitly ignores that gate when strokeHasInk is true, producing a stroked outline at the smaller size.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: comment describes the size gate before its stroke exception
- confidence: sure

## An out-of-range position from a replaced bidi engine escapes validation
- where: packages/text/src/visualGraphemes.ts:39 (visualGraphemes)
- scenario: Through the public bidi seam, use an adapter that returns UTF-16 offsets when given code points. For `['😀', 'a']` it can return `[0, 2]`. The missing owner makes visualGraphemes emit undefined as a string at an even or missing level, or throw at an odd level. The regular layout entry point explicitly drops out-of-range positions from consumer engines, so this caller should get the same validation.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: unchecked reorder index used to read grapheme owner
- confidence: sure

## A negatively tracked RTL grapheme can steal advance from the preceding slot
- where: packages/text/src/textClusters.ts:125 (clustersOf)
- scenario: In an LTR line, put an untracked A before a Hebrew bet with a combining point, using a face where the mark has no advance and setting the Hebrew run's letterSpacing to -2. In visual order the mark is reached before the bet. The mark's tracking moves the bet's pen two units back inside the preceding slot. The minimum pen is then used as the Hebrew slot's start, shortening the A's slot by two and adding those units to the Hebrew slot. The start should be where the pen first enters the grapheme, as it is for the first slot in the line.
- evidence: read
- severity: low
- fix:
- size: line
- cause: minimum constituent pen used in place of first visual pen
- confidence: sure

## Files read

packages/text/src/syntheticBold.ts
packages/text/src/syntheticItalic.ts
packages/text/src/test-seams.ts
packages/text/src/textClusters.ts
packages/text/src/textStyle.ts
packages/text/src/textToPath.ts
packages/text/src/visualGraphemes.ts

<!-- done: 10 findings, files read: 7 -->
