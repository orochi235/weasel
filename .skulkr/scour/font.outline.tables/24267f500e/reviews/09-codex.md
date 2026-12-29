## A cut-off cmap header passes the table-boundary check
- where: packages/font/src/outline/cmapCheck.ts:81 (pickedSubtable)
- scenario: Load an sfnt with a cmap whose directory length is two bytes and whose backing file continues past it → the check returns successfully before reading the encoding count, and opentype.js reads the count from outside the declared table. The check should reject the incomplete header.
- evidence: read
- severity: low
- size: line
- cause: truncated header treated as absent encoding
- confidence: sure

## The data-fork fixture leaves the resource map's header copy blank
- where: packages/font/src/outline/fontFiles.fixture.ts:150 (dataFork)
- scenario: Build a resource fork with one sfnt, as the data-fork tests do → the primary header contains the segment offsets and lengths but its copy in the first 16 bytes of the resource map is all zeros. A fixture intended to represent a Macintosh resource map should copy the header there.
- evidence: read
- severity: low
- size: line
- cause: missing resource-map header copy
- confidence: sure

## Script kerning fixtures point past the second subtable when the first changes length
- where: packages/font/src/outline/gposTable.fixture.ts:49 (perScriptKern, latnWithLanguage)
- scenario: Use a 28-byte PairPos with two pair records as the first argument and the existing 24-byte pairPos as the second → the second lookup still points 24 bytes past the first subtable's start, landing inside the first subtable and dropping the second script or language's kerning. Its offset should use the first argument's actual length.
- evidence: read
- severity: low
- size: line
- cause: hardcoded PairPos size
- confidence: sure

## One script's live kerning lookups override another script's explicit kerning disable
- where: packages/font/src/outline/gposKerning.ts:170 (lookupIndexSets)
- scenario: A variable font's Latin default kern feature is replaced at a named instance with a feature containing zero lookups, while DFLT still has a pair for A–V → the Latin set is discarded and kernOf returns the DFLT adjustment. The selected Latin feature explicitly disables kerning at that instance.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/opentypeParser.ts
- size: design
- cause: empty lookup sets discarded without retaining script identity
- confidence: sure

## Pair positioning with an unreadable coverage array suppresses legacy kerning
- where: packages/font/src/outline/gposPairValue.ts:29 (isPairPos)
- scenario: Load a font with one PairPos subtable whose Coverage format 1 header fits but whose declared glyph array is cut short, and with an A–V pair in the legacy kern table → the subtable passes isPairPos, then coverageIndex throws on the requested pair and the GPOS closure returns zero. The reader's documented fallback for a font with no readable PairPos subtable should use the legacy pair.
- evidence: read
- severity: low
- size: function
- cause: coverage header checked without its array
- confidence: sure

## A CFF2 variation store can read beyond its declared length
- where: packages/font/src/outline/cffCheck.ts:136 (checkCff2)
- scenario: Load a CFF2 font whose VariationStore length is shortened so that its region data lies after the declared end, while those bytes are present elsewhere in the CFF2 table → the check only bounds the store's starting offset, and cff2Outlines reads the item store against the whole CFF2 view. It can use out-of-store data to draw the instance instead of rejecting the truncated store.
- evidence: read
- severity: low
- fix: packages/font/src/outline/variation/cff2Outline.ts
- size: function
- cause: variation-store length ignored
- confidence: sure

## Embedding reports line ascent as capital height for older fonts
- where: packages/font/src/outline/faceEmbedding.ts:66 (embeddingOf)
- scenario: Embed a TrueType face with OS/2 version 1, ascent 900 and a flat-topped capital H rising 700 design units → FaceEmbedding.capHeight is 900 because that OS/2 version has no sCapHeight field. The PDF FontDescriptor consequently uses 900 for a capital height of 700.
- evidence: read
- severity: low
- fix: packages/font/src/outline/opentypeParser.ts
- size: function
- cause: line metric used for a missing glyph metric
- confidence: sure

## Files read

packages/font/src/outline/OutlineFace.ts
packages/font/src/outline/cffCheck.ts
packages/font/src/outline/closeContours.ts
packages/font/src/outline/cmapCheck.ts
packages/font/src/outline/dataFork.ts
packages/font/src/outline/faceEmbedding.ts
packages/font/src/outline/fontEmbedding.ts
packages/font/src/outline/fontFiles.fixture.ts
packages/font/src/outline/gposKerning.ts
packages/font/src/outline/gposPairValue.ts
packages/font/src/outline/gposTable.fixture.ts

<!-- done: 7 findings, files read: 11 -->
