## Cluster positions discard the line's horizontal alignment
- where: packages/text/src/textClusters.ts:153 (clustersOf)
- scenario: Lay out a 20-unit word in a 100-unit box with right alignment → layout places the first pen at x=80, but the first returned cluster starts at x=0. Its paths are relative to its slot, so a caller rebuilding the line at the documented box origin has no way to recover the 80-unit offset from the clusters.
- evidence: read
- severity: medium
- size: line
- cause: subtracting the laid-out line origin from the slot position
- confidence: sure

## An unavailable font on a discarded line blocks first-line clusters
- where: packages/text/src/textClusters.ts:103 (clustersOf)
- scenario: Ask for clusters for a two-line rich-text node whose title uses a loaded outline font and whose second line uses a font with no registered outlines → the run preflight throws for the second line before clustersOf can select the first line, even though no geometry from the second line is needed.
- evidence: read
- severity: medium
- fix: packages/text/src/textToPath.ts
- size: function
- cause: whole-node outline validation before first-line selection
- confidence: sure

## Backward cluster advances duplicate sections of a continuous decoration
- where: packages/text/src/textClusters.ts:141 (clustersOf)
- scenario: Use an underlined run with glyph advances 20, 5 and 20 and tracking −10, with no kerning → the cluster boundaries are 0, 10, 5 and 15. Clipping the underline independently gives pieces covering 0–10 and 5–15, while the backward slot is skipped. The original single rule is returned twice across 5–10, so independently painted semitransparent cluster rules darken that interval.
- evidence: read
- severity: medium
- size: function
- cause: clipping against each slot as though slot boundaries were monotonic
- confidence: sure

## Outline preloading misses an unloaded outline-only substitute
- where: packages/text/src/textToPath.ts:77 (facesOf)
- scenario: Set the font fallback policy to substitute, designate a registered but still unloaded outline-only face as the default, and request a missing family → the font resolver starts the default face's load but reports the requested family in its pending result. Both preload passes can finish without awaiting the default's bytes, so an immediate textToPath call can throw while the default is still loading.
- evidence: read
- severity: medium
- fix: packages/font/src/resolveFontVariant.ts
- size: function
- cause: a pending substitution loses the identity of the face being loaded
- confidence: sure

## Paint-split outlines stroke decoration rules that the renderer only fills
- where: packages/text/src/textToPath.ts:150 (walkOutlines)
- scenario: Convert underlined text with blue fill and red glyph stroke using textToPathsByPaint, then draw the returned path with its fill and stroke → the underline rectangle receives the red outline too. The renderer draws the underline as a blue rect with no stroke, and with null fill the renderer omits the rule entirely.
- evidence: read
- severity: medium
- size: function
- cause: decoration contours inherit the glyph fill-and-stroke group
- confidence: sure

## The stroke size-gate documentation contradicts the renderer
- where: packages/text/src/textStyle.ts:205 (TextPaint.stroke)
- scenario: Give atlas-backed text a painted stroke and registered outlines, then render below textOutlineMinScreenSize → the renderer's glyphOutlineD bypasses the size gate because strokeHasInk is true. The field documentation tells callers that the same text renders unstroked at that size.
- evidence: read
- severity: low
- size: line
- cause: documentation omits the painted-stroke exception to the size gate
- confidence: sure

## Letter spacing documentation promises a gap inside grapheme clusters
- where: packages/text/src/textStyle.ts:90 (TextStyle.letterSpacing)
- scenario: Set positive letter spacing on a decomposed accented letter followed by another letter → the layout applies tracking when clusterEnd is true, with no tracking between the base and combining mark. The field documentation describes tracking after each glyph, although the base and mark can each draw a glyph.
- evidence: read
- severity: low
- size: line
- cause: documentation uses glyph as the unit of tracking
- confidence: sure

## Registering bidi drops standalone break-opportunity graphemes
- where: packages/text/src/visualGraphemes.ts:34 (visualGraphemes)
- scenario: Pass graphemes `['a', '\u200B', 'b']` in LTR order → the no-engine path retains the zero-width space, but registering the built-in engine drops it. The documented filtering covers bidi controls. U+200B is a line-break opportunity, so a caller that uses the reordered strings as text also loses that break opportunity.
- evidence: read
- severity: low
- size: function
- cause: rebuilding graphemes solely from the engine's X9-filtered order
- confidence: sure

## Paint-split extraction attributes its errors to a different API
- where: packages/text/src/textToPath.ts:129 (walkOutlines)
- scenario: Call textToPathsByPaint with an atlas-only font → the exception message starts with `textToPath:`. The same wrong attribution occurs on its color-glyph and per-glyph fallback error paths, although TextOutlinesError says it names the function that was asked.
- evidence: read
- severity: low
- size: function
- cause: the shared glyph walk hardcodes one entry point's name
- confidence: sure

## Files read

packages/text/src/syntheticBold.ts
packages/text/src/syntheticItalic.ts
packages/text/src/test-seams.ts
packages/text/src/textClusters.ts
packages/text/src/textStyle.ts
packages/text/src/textToPath.ts
packages/text/src/visualGraphemes.ts

<!-- done: 9 findings, files read: 7 -->
