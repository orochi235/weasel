## Text stroke documentation says a size gate suppresses strokes that the renderer draws
- where: packages/text/src/textStyle.ts:205 (TextPaint.stroke)
- scenario: Give 12 px text a visible stroke and a face with registered outlines, with the outline threshold set above 12 px. The public stroke documentation says it renders unstroked, but glyphOutlineD explicitly bypasses the size gate for an inked stroke and the renderer draws it through the outline tier.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale size-gate documentation
- confidence: sure

## Extracted text outlines stroke decoration rectangles that the renderer only fills
- where: packages/text/src/textToPath.ts:139 (walkOutlines)
- scenario: Export underlined text with a black fill and a thick red glyph stroke as SVG outlines. The underline rectangle is appended to the same path as the glyphs, and the SVG exporter applies that path's red stroke to the rectangle. Text-on-path carries the same red stroke on its extracted bands. The text renderer paints the underline as a black fill with no stroke. Stroke-only underlined text likewise acquires an underline in extracted output even though the renderer emits none.
- evidence: read
- severity: medium
- fix: packages/text/src/textClusters.ts
- size: function
- cause: decoration paint inherits glyph stroke
- confidence: sure

## Text-on-path slots split ligature advances while moving the entire outline with one slot
- where: packages/text/src/textClusters.ts:115 (clustersOf)
- scenario: With the OpenType shaper enabled and a font that forms an fi ligature, lay fi along a tight curve. Shaping puts the entire ligature outline in the opening cell and apportions its advance between the two graphemes for caret stops. The cluster builder emits two path items using those caret shares, so the full ligature is positioned and rotated around the first share and the second share is an empty item. The ligature needs one placement over its full advance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: caret boundaries used as independent outline placement boundaries
- confidence: sure

## Backtracking tracking can transfer an underline to an undecorated cluster
- where: packages/text/src/textClusters.ts:140 (clustersOf)
- scenario: Lay out three clusters whose steps are 10, -5, and 10, with only the third cluster underlined. Its underline spans x=5..15. The first slot spans x=0..10, so it also receives an underline from x=5..10 despite its run having no underline. On a curved path those two copies are attached to different placements and can appear as separate marks.
- evidence: read
- severity: low
- fix: packages/text/src/layout/decorationMetrics.ts
- size: function
- cause: coordinate-only rule clipping loses visual slot ownership
- confidence: sure

## Text outline extraction silently drops a fallback glyph while its atlas bake is pending
- where: packages/text/src/textToPath.ts:146 (walkOutlines)
- scenario: Use a face with loaded outlines whose glyph set lacks an arrow that canvas fallback can draw, and convert the text while the fallback glyph is awaiting a deferred atlas bake. Its cell already reports drawsInk, but the outline helper tests hasGlyphQuad, which is false while page is -1, and returns null. Conversion succeeds with the arrow missing. After the bake the same conversion throws no-outlines. The missing outline should be reported before the bake as well.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts
- size: function
- cause: outline availability depends on atlas packing readiness
- confidence: sure

## Relative font weights can change when text enters the edit overlay
- where: packages/text/src/textStyle.ts:286 (fontString)
- scenario: Edit a node with fontWeight 'bolder' inside a DOM container at weight 700, using a family with 700 and 900 faces. The run resolver fixes 'bolder' at 700 and the overlay chooses its family using that same numeric weight. The shorthand still emits 'bolder', which CSS resolves relative to the container as 900, changing the selected weight or synthesizing a heavier one while editing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: CSS shorthand emits an inherited weight after layout resolves it absolutely
- confidence: sure

## Preloading outlines skips the pending atlas variant that will supply synthetic bold
- where: packages/text/src/textToPath.ts:77 (facesOf)
- scenario: Lazily register a family's regular atlas and register its matching regular outlines, then call loadTextOutlines on a bold request before either has loaded. Resolving the request starts the atlas fetch but reports the requested 700 weight while the atlas is pending. Both outline-loading passes can finish without asking for the regular outlines. Once the atlas arrives, textToPath resolves to 400 and throws outlines-loading, although the caller already awaited the outline preloader.
- evidence: read
- severity: medium
- fix: packages/font/src/resolveFontVariant.ts
- size: function
- cause: pending resolution hides the chosen fallback variant
- confidence: sure

## Letter-spacing documentation gives the wrong width for a decomposed grapheme
- where: packages/text/src/textStyle.ts:90 (TextStyle.letterSpacing)
- scenario: Give decomposed e plus U+0301 a letter spacing of 4. Even when an unshaped face supplies separate glyphs for the base and mark, layout adds 4 total because it applies tracking only at the grapheme boundary. The public style documents 4 after each glyph, which predicts 8.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tracking documented per glyph instead of per grapheme
- confidence: sure

## The textToPath docs say spaces return an empty path even when they draw a rule
- where: packages/text/src/textToPath.ts:175 (textToPath)
- scenario: Call textToPath on a single space with a loaded face, black fill and underline enabled. The space makes no glyph contour, but the function returns a rectangle for its visible underline. The unconditional only-spaces example says the returned path is empty.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty-path documentation omits decoration geometry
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
