## Solid paint opacity reaches the color matrix too late
- where: packages/pdf/src/color.ts:26 (solidColor)
- scenario: A solid red fill at 50% paint opacity inside a group whose color matrix doubles alpha renders fully opaque on canvas. PDF doubles and clamps the original alpha of 1 first, then multiplies by 0.5, producing a translucent fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paint opacity multiplied after color mapping
- confidence: sure

## PDF rounds small rotations away at ordinary page sizes
- where: packages/pdf/src/content.ts:14 (affinePlaces)
- scenario: A path extending 1000 points from its origin in a group rotated by 0.001 degrees should move about 0.01745 points at its far end. Both off-diagonal coefficients round to zero because each axis has unit length, so the exported path is unrotated.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: matrix precision ignores the extent of transformed coordinates
- confidence: sure

## Nested shears understate the precision needed for path coordinates
- where: packages/pdf/src/content.ts:24 (stretch)
- scenario: Ten nested groups with affine linear part [1, 0.9, 0.9, 1] stretch the diagonal by 1.9 per group. The writer budgets for about 1.345 per group and rounds a local x of 0.00000049 to zero, moving the point by about 0.00015 page units along each axis and exceeding the stream's stated error bound.
- evidence: read
- severity: low
- fix:
- size: function
- cause: largest column norm understates maximum stretch
- confidence: sure

## Dropped text still affects the document language
- where: packages/pdf/src/drawCommands.ts:172 (writeOne)
- scenario: Export an English text command and a French text command with a NaN x coordinate. The text writer adds French to the document language set before writing the failing text matrix. Rollback drops the French content but retains French in the set, so the catalog omits the language even though all surviving text is English.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: function
- cause: command rollback leaves language metadata behind
- confidence: sure

## Default PDF export subsets fonts that prohibit subsetting
- where: packages/pdf/src/fonts/embedFont.ts:146 (Face.write)
- scenario: Use an embeddable TrueType face with OS/2 fsType bit 0x0100 set. The registry permits embedding and the default PDF path strips unused outlines anyway. The face's flag requires embedding the full program if it is embedded.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/OutlineFace.ts, packages/font/src/outline/opentypeParser.ts
- size: design
- cause: embedding metadata carries permission to embed but drops the no-subsetting flag
- confidence: sure

## Whole-font embedding can copy a known out-of-bounds table into the PDF
- where: packages/pdf/src/fonts/embedFont.ts:222 (DocumentFonts.load)
- scenario: With subsetFonts false, pass a face whose gasp directory entry points beyond the font bytes, as in the subset regression fixture. Validation ignores gasp because the subsetter drops it, but whole embedding keeps the original directory and bytes. The PDF receives a malformed font program instead of drawing outlines and reporting the invalid face.
- evidence: read
- severity: low
- fix: packages/pdf/src/fonts/subset.ts
- size: function
- cause: whole embedding uses a validator that assumes tables will be stripped
- confidence: sure

## Composite glyphs can reference nonexistent components and still pass validation
- where: packages/pdf/src/fonts/subset.ts:157 (checkTrueType)
- scenario: A TrueType face's composite glyph has a complete component record whose glyph ID equals numGlyphs. Validation accepts the record. The subset closure skips the missing ID and copies the composite with its invalid reference intact, so the PDF embeds a broken glyph instead of rejecting the face for outline fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: composite records are checked for byte bounds only
- confidence: sure

## An out-of-range glyph from a custom font source is accepted for embedding
- where: packages/pdf/src/fonts/embedFont.ts:85 (Face.useGlyph)
- scenario: A custom PdfFontSource pairs a glyph map with a different cut of the same font and returns glyph ID 700 for a face containing 650 glyphs. The writer allocates code 700 and can emit it with Identity mapping, while the subsetter ignores the absent outline. The glyph is missing from the rendered PDF even when the source's outline fallback could draw it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: useGlyph rejects only glyph zero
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

<!-- done: 8 findings, files read: 9 -->
