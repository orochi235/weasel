## A color matrix sees the wrong alpha on a translucent solid
- where: packages/pdf/src/color.ts:27 (solidColor)
- scenario: Fill a path with opaque red at paint opacity 0.5 in a group whose matrix adds 0.25 to alpha. The renderer feeds 0.5 to the matrix and paints at 0.75. The PDF feeds 1 to the matrix, clamps it to 1 and then paints at 0.5. Matrices that use alpha to compute RGB also produce different colors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paint opacity applied after the matrix
- confidence: sure

## Rounding an affine's linear coefficients shifts paths with large local coordinates
- where: packages/pdf/src/content.ts:46 (ContentStream.op)
- scenario: Under a group scaled by 1/3 and translated by −3000 points, a path starting at local x=9000 should start at page x=0. The stream writes the scale as 0.33333 and the path starts at −0.03 points, exceeding the stream's 0.0001-point accuracy target. Larger local coordinates make the shift visible.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: coefficient precision ignores local coordinate magnitude
- confidence: sure

## Decimal selection underestimates how much a shear amplifies coordinate rounding
- where: packages/pdf/src/content.ts:24 (stretch)
- scenario: Use a group with affine [1, 0, 0.96, 0.28, 0, 0] and an endpoint at (10.000049, 10.000049). Both column lengths are 1, so the stream writes both coordinates as 10. The page x error is about 0.000096 for one group and exceeds 0.0001 when a second such group is nested within it, while the tracked scale is still 1.
- evidence: read
- severity: low
- fix:
- size: function
- cause: longest column used as transform norm
- confidence: sure

## A shaded fill with infinite opacity is painted as fully opaque
- where: packages/pdf/src/drawCommands.ts:83 (writeShadedFill)
- scenario: Export a gradient with opaque stops and paint opacity Infinity. The shading returns infinite alpha, the comparison treats it like normal full opacity, and the command is painted without a skip. A solid fill with the same opacity reaches the number check and is dropped.
- evidence: read
- severity: low
- fix:
- size: line
- cause: opacity shortcut bypasses finite-number validation
- confidence: sure

## Dropping invalid text can change the surviving document's inferred language
- where: packages/pdf/src/drawCommands.ts:172 (writeOne)
- scenario: Export valid English text and a French embedded-text command with x=NaN, with no explicit document language. The French run adds its language before writing its text matrix, which throws. Its operators are rolled back, but its language remains in the set, so the catalog loses the English language it would infer from the surviving text.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: function
- cause: command rollback leaves language bookkeeping behind
- confidence: sure

## Gradient and texture fills silently discard vertex colors
- where: packages/pdf/src/drawCommands.ts:106 (writeFill)
- scenario: Supply a polygon with red vertex colors and a blue gradient as its fill. The renderer uses the vertex colors and takes only opacity from the gradient. The PDF paints the blue gradient and reports no approximation. Texture fills take the same early return.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paint dispatch precedes vertex-color handling
- confidence: sure

## Composite replay includes commands the PDF writer already dropped
- where: packages/pdf/src/drawCommands.ts:56 (pageThrough)
- scenario: Draw a filled rectangle with a native stroke whose miter limit is Infinity, then a group with a rasterized composite over that rectangle. The native stroke's number check rolls back the entire rectangle in the PDF stream. Composite replay slices the original command list, passing the rectangle to the hook again. The renderer draws its valid fill before processing its stroke, so the composite can put back pixels from the rejected rectangle.
- evidence: read
- severity: low
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: replay uses original input instead of accepted commands
- confidence: likely

## Default subsetting ignores a TrueType font's No Subsetting flag
- where: packages/pdf/src/fonts/embedFont.ts:146 (Face.write)
- scenario: Register a TrueType face whose OS/2 fsType has bit 0x0100 set and allows embedding. With the default options the writer removes unused glyphs from the program even though the font requires whole embedding.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/OutlineFace.ts, packages/font/src/outline/opentypeParser.ts
- size: design
- cause: embedding eligibility does not carry subsetting permission
- confidence: sure

## Different embedded fonts can receive the same subset tag in one PDF
- where: packages/pdf/src/fonts/embedFont.ts:147 (Face.write)
- scenario: Embed two faces whose space maps to the same glyph ID and use only that glyph in each, or register different builds of a face with the same PostScript name and use the same common glyph IDs. Both get the same six-letter tag because the hash uses only glyph IDs. PDF requires distinct tags for distinct subsets in one document. With equal PostScript names the entire BaseFont name collides as well.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subset tags have no document-wide uniqueness check
- confidence: sure

## The writer runs out of alternate glyph codes while nearly all codes are free
- where: packages/pdf/src/fonts/embedFont.ts:90 (Face.useGlyph)
- scenario: Embed a 65,535-glyph CJK face and use a glyph with three distinct readings or width overrides. Its first code equals its glyph ID and its second uses FFFF. The third returns null and falls back to outlines even if no other glyph was used and tens of thousands of codes remain free.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unused glyph IDs permanently reserved as first-use codes
- confidence: sure

## An out-of-range glyph ID bypasses the outline fallback
- where: packages/pdf/src/fonts/embedFont.ts:86 (Face.useGlyph)
- scenario: A custom font source supplies a 500-glyph face for a run whose shaper chose glyph 600 from another version. The writer accepts it and emits a text code, although the subset has no such outline. If an alternate reading of a valid glyph is also allocated at code 600, the shaped glyph can instead reuse that unrelated reading's code slot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: glyph ID checked only for zero
- confidence: sure

## Malformed composite glyphs pass the TrueType preflight
- where: packages/pdf/src/fonts/subset.ts:56 (componentsOf)
- scenario: Supply a font with a composite whose component references an index past maxp.numGlyphs or whose final component sets WE_HAVE_INSTRUCTIONS and ends before the declared instruction bytes. Validation accepts both. Subsetting copies the invalid glyph unchanged, so the PDF can contain a glyph a reader cannot render instead of taking the outline fallback on a failed preflight.
- evidence: read
- severity: low
- fix:
- size: function
- cause: composite scan checks component record lengths only
- confidence: sure

## Whole embedding can copy out-of-bounds tables that validation ignored
- where: packages/pdf/src/fonts/subset.ts:36 (readTables)
- scenario: Supply a TrueType embedding whose core glyph tables are sound but whose name table directory entry points past the file. With subsetFonts disabled, the PDF preflight ignores the bad entry and embeds the original invalid bytes. Ignoring the entry is safe when the subset drops the table.
- evidence: read
- severity: low
- fix: packages/pdf/src/fonts/embedFont.ts
- size: function
- cause: whole embedding reuses subset-only validation
- confidence: sure

## Rolling back a painted path leaves its unused shading in the PDF
- where: packages/pdf/src/drawCommands.ts:173 (writeOne)
- scenario: Export a path with a conic fill and a native stroke whose miter limit is Infinity. Its shading and page resource are registered before the stroke fails. The catch drops the path operators but keeps the resource and completed shading objects, so the output still carries the conic shading's data. Repeating rejected paths can substantially grow the file without adding any marks.
- evidence: read
- severity: low
- fix: packages/pdf/src/objects.ts, packages/pdf/src/resources.ts
- size: design
- cause: command rollback keeps registered resources and completed objects
- confidence: sure

## Files read

packages/pdf/src/color.ts
packages/pdf/src/content.ts
packages/pdf/src/deflate.ts
packages/pdf/src/drawCommands.ts
packages/pdf/src/export.ts
packages/pdf/src/fonts/embedFont.ts
packages/pdf/src/fonts/fontSource.ts
packages/pdf/src/fonts/subset.ts
packages/pdf/src/fonts/toUnicode.ts

<!-- done: 14 findings, files read: 9 -->
