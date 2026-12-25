## An abandoned shaped cluster can leave an unused font object in the PDF
- where: packages/pdf/src/fonts/embedFont.ts:102 (Face.useGlyph)
- scenario: A shaped cluster contains a supported base glyph followed by glyph 0 for a missing mark. The first useGlyph call reserves the font object and records a CID, then the second returns null and segmentGlyph falls back for the whole cluster. Even when that is the only cluster for this face, finish embeds the font and its unused CID. If the face is used elsewhere, the subset and ToUnicode also include the abandoned reading.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: function
- cause: glyph registration commits before cluster acceptance
- confidence: sure

## TrueType validation accepts a simple glyph whose flag run exceeds its point count
- where: packages/pdf/src/fonts/subset.ts:82 (checkSimple)
- scenario: A registered TrueType face contains a glyph whose contour ends at point zero and whose flag repeats twice. The validator clamps that run to one point, so the malformed record can pass and be copied unchanged into the embedded font. The writer should reject the face and take its outline fallback.
- evidence: read
- severity: low
- fix: packages/pdf/src/fonts/subset.ts
- size: line
- cause: excess flag repetitions are clipped during validation
- confidence: sure

## TrueType validation accepts cyclic composite glyphs
- where: packages/pdf/src/fonts/subset.ts:203 (checkTrueType)
- scenario: A registered TrueType face has two composite glyphs referencing each other. Both references pass the range check, and closure stops revisiting them but copies both unchanged when either is used. The embedded font then contains a glyph with no resolvable outline instead of recording the embedding failure and trying the fallback.
- evidence: read
- severity: low
- fix: packages/pdf/src/fonts/subset.ts
- size: function
- cause: component references checked individually without checking for cycles
- confidence: sure

## Matrix rounding erases small rotations on ordinary page geometry
- where: packages/pdf/src/content.ts:18 (affinePlaces)
- scenario: On an unscaled page, a group rotates a 1,000-point baseline by 0.002 degrees around its start. Both axes are about unit length and perpendicular, so all four linear terms get four decimals. The sine terms round to zero and the far end loses roughly 0.035 points of displacement, exceeding the content stream's stated 0.0001-point precision.
- evidence: read
- severity: medium
- fix: packages/pdf/src/images.ts
- size: design
- cause: linear coefficients are rounded without accounting for the coordinates they multiply
- confidence: sure

## A composite replay can bring back an image the PDF writer skipped
- where: packages/pdf/src/drawCommands.ts:158 (writeCommand)
- scenario: A page draws a bitmap and then a group with a rasterized backdrop composite. The supplied readPixels callback throws for the bitmap, but the independent renderer used for rasterize can still sample it. writeImage reports the skip and returns without marking the command dropped. pageThrough includes it in the later composite backdrop, so it can reappear inside the rasterized area even though the direct export skipped it.
- evidence: read
- severity: medium
- fix: packages/pdf/src/images.ts
- size: function
- cause: image skip is recorded only as a diagnostic
- confidence: sure

## Composite instruction validation only consults the last component
- where: packages/pdf/src/fonts/subset.ts:113 (componentsOf)
- scenario: A two-component glyph sets WE_HAVE_INSTRUCTIONS on the first component and omits the instruction length and bytes after the second one. The font package's glyph reader treats the flag on any component as requiring the trailer. PDF validation only inspects the last component's flags, then embeds the truncated glyph.
- evidence: read
- severity: low
- fix: packages/pdf/src/fonts/subset.ts
- size: function
- cause: earlier components' instruction flags are discarded
- confidence: sure

## Files read

packages/pdf/src/color.ts
packages/pdf/src/content.ts
packages/pdf/src/coverage.ts
packages/pdf/src/deflate.ts
packages/pdf/src/drawCommands.ts
packages/pdf/src/export.ts
packages/pdf/src/fonts/embedFont.ts
packages/pdf/src/fonts/fontSource.ts
packages/pdf/src/fonts/sfnt.fixture.ts
packages/pdf/src/fonts/subset.ts
packages/pdf/src/fonts/toUnicode.ts

<!-- done: 6 findings, files read: 11 -->
