## Rounded transform coefficients visibly displace geometry far from a group origin
- where: packages/pdf/src/content.ts:43 (ContentStream.op)
- scenario: A group scales by one third and contains a path around local x=9000. PDF writes the scale as 0.3333, putting x=9000 at 2999.7 points instead of 3000. Writing the path coordinates with more decimals cannot recover the coefficient precision.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: coefficient precision ignores the coordinates it multiplies
- confidence: sure

## Nested shears can magnify coordinate rounding into visible errors
- where: packages/pdf/src/content.ts:24 (stretch)
- scenario: Nest twelve groups using the affine [0.8, 0.6, 0.6, 0.8, 0, 0] with a path point at (1.000049, 1.000049). Each column has length 1, so the stream keeps four decimals and emits (1, 1). The combined transform amplifies the lost diagonal displacement by 1.4^12, over 0.002 points per axis despite the stated 0.0001-point bound.
- evidence: read
- severity: low
- fix:
- size: function
- cause: maximum column norm underestimates affine stretch
- confidence: sure

## Positive-infinite gradient opacity silently exports as opaque
- where: packages/pdf/src/drawCommands.ts:83 (writeShadedFill)
- scenario: Export a linear gradient with opaque stops and opacity Infinity. Its alpha passes the opaque fast path, so the gradient is painted with no skip entry. The documented non-finite handling should drop and report the path, as the solid-fill branch does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: opacity fast path bypasses finite-number validation
- confidence: sure

## Vertex-color approximations go unreported for gradient and texture fills
- where: packages/pdf/src/drawCommands.ts:106 (writeFill)
- scenario: A filled polygon supplies a gradient and contrasting per-anchor RGBA values. The renderer uses the vertex colors with the fill's opacity. PDF draws the gradient and produces no approximation entry because it returns before the vertex-color check. Texture fills have the same reporting gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: vertex-color diagnostic is confined to the solid branch
- confidence: sure

## A composite raster receives commands the writer already dropped
- where: packages/pdf/src/drawCommands.ts:56 (pageThrough)
- scenario: A page starts with a rectangle at x=NaN, then a valid rectangle, then a destination-out group. The writer drops the first rectangle. The composite raster hook receives it again in the raw prefix, so a hook that rejects non-finite paths rejects the valid composite too. The backdrop replay should contain the drawing that survived export up to that point.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: backdrop replay uses raw commands instead of accepted drawing
- confidence: sure

## Different embedded font subsets reuse the same six-letter tag
- where: packages/pdf/src/fonts/embedFont.ts:147 (Face.write)
- scenario: Draw just A in two TrueType faces whose cmap maps it to glyph 36, as is common across weights of a family. Both subsets get the same tag because it is derived entirely from the glyph IDs. Subset tags must distinguish distinct subsets within the document, including when their glyph IDs match.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subset tag omits face identity and collision handling
- confidence: sure

## Default embedding subsets fonts marked No Subsetting
- where: packages/pdf/src/fonts/embedFont.ts:146 (Face.write)
- scenario: Export text from a TrueType face with OS/2 fsType 0x0104, which allows preview and print embedding and requires full embedding. The font registry accepts the outlines, and the default path strips unused glyphs. The embedding path should honor the No Subsetting bit by using the full program.
- evidence: read
- severity: medium
- fix: packages/pdf/src/fonts/subset.ts
- size: function
- cause: subset decision ignores the font's No Subsetting bit
- confidence: sure

## WOFF TrueType faces embed despite the documented outline fallback
- where: packages/pdf/src/fonts/fontSource.ts:12 (registryFontSource)
- scenario: Register an embeddable WOFF 1 wrapping a TrueType face, then export text that uses it. The registry supplies the decoded TrueType sfnt and the writer embeds selectable text. The README specifically says a face registered from WOFF is drawn as outlines. The documentation should describe the decoded TrueType behavior.
- evidence: read
- severity: low
- fix: packages/pdf/README.md
- size: line
- cause: documented fallback predates WOFF-to-sfnt embedding
- confidence: sure

## Font validation accepts composite references to nonexistent glyphs
- where: packages/pdf/src/fonts/subset.ts:157 (checkTrueType)
- scenario: A damaged or custom-supplied face contains a composite used by an accented character whose component ID is at or beyond maxp.numGlyphs. Validation checks component record length alone. Subsetting drops the invalid ID from the closure but copies the composite unchanged, leaving the exported font with a dangling component. The face should fail validation and use the documented fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: composite glyph indices are never validated
- confidence: sure

## Font validation accepts truncated glyph records
- where: packages/pdf/src/fonts/subset.ts:57 (componentsOf)
- scenario: A damaged face has a nonempty six-byte glyph record at the offsets listed in loca. It has no room for the ten-byte glyph header, yet validation treats it the same as a zero-length glyph and the subset copies it verbatim. The writer should reject the face through its outline fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truncated glyph headers treated as empty glyphs
- confidence: sure

## Dropped text can suppress the PDF's document language
- where: packages/pdf/src/drawCommands.ts:172 (writeOne)
- scenario: Draw valid English text, then a French text command whose x is NaN. The text writer records French before writing the text matrix. Command rollback removes the French operators but leaves French in the language set, so the catalog omits the English language that it would have inferred from the surviving text.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: function
- cause: language tracking is outside command rollback
- confidence: sure

## Whole-font embedding accepts corrupt tables that subsetting would discard
- where: packages/pdf/src/fonts/subset.ts:35 (readTables)
- scenario: A custom embedding source supplies a TrueType sfnt with intact glyph tables and a name table whose declared range extends beyond the file. With subsetFonts false, validation ignores the invalid name record and the writer embeds the original damaged bytes. The documented unreadable-font fallback should apply on the whole-font path.
- evidence: read
- severity: low
- fix: packages/pdf/src/fonts/embedFont.ts
- size: function
- cause: whole-font validation uses the subset table allowlist
- confidence: sure

## Large faces can run out of glyph aliases while almost every PDF code is free
- where: packages/pdf/src/fonts/embedFont.ts:92 (Face.useGlyph)
- scenario: A 65,535-glyph TrueType face maps three Unicode characters to the same glyph. On a page using just those characters, the first reading takes the glyph ID, the second takes FFFF and the third falls back to an outline. The interface promises to exhaust the two-byte space before falling back, but all the unused glyph-ID slots were reserved.
- evidence: read
- severity: low
- fix:
- size: design
- cause: code allocation reserves an identity slot for every glyph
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

<!-- done: 13 findings, files read: 9 -->
