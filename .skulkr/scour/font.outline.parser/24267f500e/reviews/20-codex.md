## Machine-font requests keep sharing a failed local registration
- where: packages/font/src/outline/localFonts.ts:262 (registerLocalFontOutlines)
- scenario: A machine-font request holds a face and its first blob read fails. A later request enumerates the same face successfully, but retains the old failed slot and returns the family without ever trying the fresh FontData source. The face stays on the fallback tier even if the failed read was transient.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: shared hold reuse ignores load status
- confidence: sure

## Enumeration order can make an oblique face win the italic slot
- where: packages/font/src/outline/localFonts.ts:193 (chooseFaces)
- scenario: An installed family exposes separate Italic and Oblique faces at the same weight, with Oblique first. Both have zero qualifiers and become the same italic slot, so the outlines and their local() source use Oblique for a request that CSS resolves to the actual Italic. Prefer an actual Italic when both are present.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: tied candidates lose their original slant
- confidence: sure

## XLight is registered at the Light weight
- where: packages/font/src/outline/localFonts.ts:95 (weightOf)
- scenario: A font exposes the XLight style that the local-font registration tests explicitly exercise. It lands in the 300 slot from the Light substring, although XLight denotes Extra Light and belongs in the 200 slot. If Light is also installed, Light takes the shared slot and Extra Light gets no outlines.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: missing abbreviated extra-light weight
- confidence: sure

## A name record can point into the record headers and shadow a valid name
- where: packages/font/src/outline/nameTable.ts:32 (nameRecords)
- scenario: A stored font has a damaged name table with an in-bounds storage offset pointing into the directory and an early name ID 6 record pointing into that directory. Header bytes decode to a nonempty string, so the collection member name can be lost even if a later record points to its real string. The parser should disregard references that point into metadata.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: string bounds check has no metadata boundary
- confidence: sure

## Tagged English names lose to earlier translated names
- where: packages/font/src/outline/namedFace.ts:51 (nameRank)
- scenario: A variable font has format 1 language-tag records for Japanese and English, in that order, and no explicit PostScript name for its Bold instance. The lookup gives both records the same rank, uses the Japanese subfamily to derive the name, and fails to match the English PostScript name even though the table supplies the English strings.
- evidence: read
- severity: low
- fix: packages/font/src/outline/nameTable.ts
- size: function
- cause: name ranking ignores table language tags
- confidence: sure

## Named CFF2 outlines use a 1000-unit scale in fonts with other em sizes
- where: packages/font/src/outline/opentypeParser.ts:207 (instancePath)
- scenario: A CFF2 variable font uses 2048 units per em. Its named instance gets a fresh blended path from opentype.js without the unitsPerEm property that its normal glyph loader adds. emPath then uses opentype.js's 1000-unit fallback. A point at 1024 units draws at 1.024 em instead of 0.5 em while advances still divide by 2048.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: blended path loses its scale metadata
- confidence: sure

## CFF2 contours and spacing use different coordinates with avar version 2
- where: packages/font/src/outline/opentypeParser.ts:207 (instancePath)
- scenario: A named CFF2 instance has an avar version 2 cross-axis adjustment that changes the normalized weight at a particular width. Advances and kerning use Weasel's normalized coordinates with that adjustment. The CFF2 drawing branch sends user coordinates to opentype.js, whose avar reader only uses per-axis segment maps, so contours use the unadjusted weight.
- evidence: read
- severity: low
- fix: none
- size: design
- cause: separate variation normalization for CFF2 geometry
- confidence: sure

## CFF2 contours can keep using a prior variation region after vsindex
- where: packages/font/src/outline/opentypeParser.ts:207 (instancePath)
- scenario: A valid CFF2 glyph blends an operand, switches variation data with vsindex, and blends another operand at different region weights. The opentype.js interpreter delegated to here changes the index without invalidating its cached blend vector, so the second blend uses the first region weights. Different region counts can also make it consume the wrong number of operands.
- evidence: read
- severity: low
- fix: none
- size: design
- cause: stale blend vector in the CFF2 interpreter
- confidence: sure

## CFF2 glyphs without blended contours can all fail to draw
- where: packages/font/src/outline/opentypeParser.ts:154 (createOutlineFace.glyphD)
- scenario: A CFF2 font has fixed charstrings without a vstore, for example a font whose variation only affects metrics. The parser accepts it, but lazy glyph decoding dereferences the absent CFF2 variation store before reading any operators, so even fixed outlines throw when requested.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: delegated CFF2 decoder assumes an optional variation store is present
- confidence: sure

## A reused parsed font can draw a different instance in the default outline face
- where: packages/font/src/outline/opentypeParser.ts:154 (createOutlineFace.glyphD)
- scenario: A consumer registers a parsed CFF2 variable font with its original bytes, then uses the same opentype.js font to preview another variation before Weasel first draws a glyph. The lazy CFF2 loader reads the preview coordinates and caches those contours. Weasel's default face draws them while using kerning for the stored default, and its advance lookup can also pick up advanceWidth mutations made by the preview.
- evidence: read
- severity: medium
- fix: none
- size: design
- cause: default face reads mutable glyph paths and metrics from the shared parser
- confidence: sure

## Files read
packages/font/src/outline/localFonts.ts
packages/font/src/outline/nameTable.ts
packages/font/src/outline/namedFace.ts
packages/font/src/outline/opentypeParser.ts
packages/font/src/outline/outlineDom.ts

<!-- done: 10 findings, files read: 5 -->
