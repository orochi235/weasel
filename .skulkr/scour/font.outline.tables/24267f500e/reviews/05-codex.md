## A truncated format 4 glyph array passes cmap validation
- where: packages/font/src/outline/cmapCheck.ts:30 (checkCmap)
- scenario: An imported font maps an ordinary BMP character through a nonzero idRangeOffset, and its cmap table ends after the segment arrays but before the glyph ID named by that offset. The validator accepts the segment count and range. The downstream parser reads the glyph ID from outside cmap in the enclosing font buffer, so the character can map to unrelated bytes instead of the damaged table being refused.
- evidence: read
- severity: medium
- size: function
- cause: format 4 validation bounds the segment arrays without bounding the glyph array references
- confidence: likely

## CFF validation accepts a truncated custom charset
- where: packages/font/src/outline/cffCheck.ts:52 (checkCff)
- scenario: A CFF 1 font with more than one glyph has a custom format 0 charset with its format byte present and its last SID missing. The preflight passes because it checks only that the charset starts in the table. The downstream parser still tries to read the SID and can read into adjacent sfnt data. The preflight should refuse the truncated charset.
- evidence: read
- severity: low
- size: function
- cause: custom charset offset is checked without validating its extent
- confidence: likely

## Replacing a face between load and lookup can drop an embedding
- where: packages/font/src/outline/fontEmbedding.ts:13 (fontEmbedding)
- scenario: Call fontEmbedding for a ready face, then synchronously register a replacement with the same family, weight and style before awaiting the result. loadFontOutlines already resolved ready for the old face. The continuation asks outlineFace for the replacement and gets null while that valid face loads. The request should either return the face whose ready state it observed or await the replacement as loadFontOutlines does for replacements during loading.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/outlineRegistry.ts
- size: function
- cause: readiness and face identity come from separate lookups across an await
- confidence: sure

## Collection fixtures place later members at unaligned offsets
- where: packages/font/src/outline/fontFiles.fixture.ts:115 (collectionOf)
- scenario: The collectionNames test places tinyFont('Probe-Regular') before tinyFont('Probe-Bold'). The first fixture occupies 59 bytes, so the second directory starts at byte 79 and the second name table at byte 107. The fixture yields unaligned table offsets where a TTC should have four-byte-aligned tables, so it exercises an invalid layout while standing in for an ordinary collection.
- evidence: read
- severity: low
- size: function
- cause: member placement advances by raw byte length without padding
- confidence: sure

## A truncated extension target suppresses otherwise usable legacy kerning
- where: packages/font/src/outline/gposKerning.ts:276 (pairSubtables)
- scenario: An imported font has a working legacy kern pair for AV and a GPOS kern feature consisting of one extension whose PairPos target was truncated. The extension header is readable, so the out-of-range target is put in the lookup set. The reader returns a kerning function that reports zero for AV, and the parser skips the legacy table. A GPOS feature without a usable pair subtable should take the legacy fallback.
- evidence: read
- severity: medium
- size: function
- cause: lookup eligibility counts unvalidated extension targets
- confidence: sure

## CFF2 fonts can pass preflight and then exhaust the INDEX budget on shared subroutines
- where: packages/font/src/outline/cffCheck.ts:110 (checkPrivate)
- scenario: A CFF2 font has several Font DICTs sharing a Private DICT with one Local Subr INDEX. Preflight charges that INDEX once. The CFF2 outline reader in cff2Outline.ts reparses and charges it for every Font DICT. When the shared INDEX is large enough, a font whose distinct INDEXes fit inside its table is refused with the over-budget error while opening.
- evidence: read
- severity: low
- fix: packages/font/src/outline/variation/cff2Outline.ts
- size: function
- cause: preflight deduplicates local subroutine reads and the CFF2 outline reader does not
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

<!-- done: 6 findings, files read: 10 -->
