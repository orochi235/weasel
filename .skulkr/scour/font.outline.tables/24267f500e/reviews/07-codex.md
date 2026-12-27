## A truncated format 4 glyph array passes the cmap check
- where: packages/font/src/outline/cmapCheck.ts:24 (checkCmap)
- scenario: An imported font retains the format 4 segment records but loses the final glyph IDs in a nonzero-idRangeOffset segment → the check accepts it based on the segment record size, although lookup needs bytes outside the cmap. The check should reject the out-of-table glyph reads before parsing.
- evidence: read
- severity: low
- size: function
- cause: glyph array references are unchecked
- confidence: sure

## The CFF2 check and outline reader count shared Local Subr INDEXes differently
- where: packages/font/src/outline/cffCheck.ts:111 (checkPrivate)
- scenario: Load a CFF2 face whose Font DICTs share a Private DICT and its Local Subr INDEX. The structural check charges the shared INDEX once, but cff2Outlines calls readIndex for every Font DICT. With enough references to a substantial shared INDEX, the second pass exhausts the budget and rejects the face even though the shared bytes passed the check. Both passes should reuse the decoded INDEX.
- evidence: read
- severity: low
- fix: packages/font/src/outline/variation/cff2Outline.ts
- size: function
- cause: inconsistent reuse of shared indexes
- confidence: sure

## Replacing a ready registration can make fontEmbedding return before its replacement loads
- where: packages/font/src/outline/fontEmbedding.ts:13 (fontEmbedding)
- scenario: Start fontEmbedding for a ready face, then synchronously replace that variant with a new registration before awaiting the result. loadFontOutlines returns the old slot's ready status, then outlineFace looks up the new slot, starts its load, and returns null. The same request made while the old slot is still loading waits for the replacement. The embedding request should wait for the current variant in both sequences.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/outlineRegistry.ts
- size: function
- cause: load status and face are read across an asynchronous registration change
- confidence: sure

## The collection fixture places members at unaligned offsets
- where: packages/font/src/outline/fontFiles.fixture.ts:115 (collectionOf)
- scenario: collectionNames.test.ts builds a collection beginning with tinyFont('Probe-Regular'), which is 59 bytes long. The next member starts at offset 79, so its directory and its name table are off their four-byte boundaries. The fixture should produce aligned TTC offsets so its examples represent files a stricter font reader accepts.
- evidence: read
- severity: low
- size: function
- cause: member size is added without alignment padding
- confidence: sure

## An empty default kern feature activates unreferenced lookups
- where: packages/font/src/outline/gposKerning.ts:155 (lookupIndexSets)
- scenario: Import a variable font whose default Latin LangSys references a kern feature that a matching FeatureVariations record replaces with an empty table. If the FeatureList also contains an unused kern feature with an AV lookup, the empty set gets discarded and the fallback applies the unused lookup. The fallback is for fonts with no LangSys reference to kern and should leave AV unkerned in this instance.
- evidence: read
- severity: low
- size: function
- cause: an empty lookup set is treated as an absent feature reference
- confidence: sure

## A cut-off PairPos value can suppress the next valid subtable
- where: packages/font/src/outline/gposPairValue.ts:47 (pairValue)
- scenario: A damaged GPOS directory cuts a format 1 pair record after its second-glyph ID and first XAdvance, but before the second glyph's declared ValueRecord. A lookup ordering this record first and a complete matching subtable second returns the cut-off record's XAdvance. The lookup's malformed-subtable rule should skip the incomplete record and use the complete match. The format 2 return also accepts a cell whose unread tail lies past the table.
- evidence: read
- severity: low
- size: function
- cause: only the fields used for XAdvance are checked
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
