## First-line extraction requires outlines for runs on later wrapped lines
- where: packages/text/src/textClusters.ts:162 (clustersOf)
- scenario: Set an outlinable run containing "Hello " followed by "world" in a canvas-measurable face without registered outlines, and wrap in a box that fits only "Hello" on the first line. The preflight throws for the second run because there is no hard break. The first laid line can be extracted without the second run's outlines.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts
- size: function
- cause: hard-break cutoff used for a laid-line result
- confidence: sure

## Lazy atlas variant hides the outline face from the preload
- where: packages/text/src/textToPath.ts:77 (facesOf)
- scenario: Register a regular atlas lazily and register its regular outlines. Request bold text and await loadTextOutlines. Variant resolution starts the regular atlas load but reports the requested bold variant while the atlas is pending. Both outline passes can finish before the atlas, without loading the regular outlines. After the atlas lands, textToPath resolves to the regular face and throws outlines-loading despite the completed preload.
- evidence: read
- severity: medium
- fix: packages/font/src/resolveFontVariant.ts, packages/font/src/resolveResult.ts
- size: design
- cause: pending atlas result omits the selected variant
- confidence: sure

## Paint grouping flattens translucent decoration and glyph overlaps
- where: packages/text/src/textToPath.ts:157 (walkOutlines)
- scenario: Convert a half-opacity filled "H" with strikethrough using textToPathsByPaint. The glyph and strike share one fill group, so filling the compound path paints their overlap once at 50% opacity. The renderer paints the strike over the glyph as a separate draw, producing 75% opacity at the intersection.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts
- size: design
- cause: glyph and decoration draws coalesced by paint
- confidence: sure

## Files read

packages/text/src/syntheticBold.ts
packages/text/src/syntheticItalic.ts
packages/text/src/test-seams.ts
packages/text/src/textClusters.ts
packages/text/src/textStyle.ts
packages/text/src/textToPath.ts
packages/text/src/visualGraphemes.ts

<!-- done: 3 findings, files read: 7 -->
