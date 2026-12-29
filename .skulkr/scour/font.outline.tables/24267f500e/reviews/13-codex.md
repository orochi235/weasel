## Both two-script GPOS fixtures misplace the second subtable when the first is not 24 bytes
- where: packages/font/src/outline/gposTable.fixture.ts:62 (perScriptKern), packages/font/src/outline/gposTable.fixture.ts:84 (latnWithLanguage)
- scenario: Pass a format 1 subtable with two PairValueRecords for the first script and pairPos(2, -50) for the second. The three extra words move the second subtable six bytes later, but the second lookup still points 32 bytes past its header. Tests using the fixture then read bytes from the first subtable where the second should start.
- evidence: read
- severity: low
- size: line
- cause: fixed offset for a variable-length input
- confidence: sure

## Format 1 PairPos can block legacy kerning even when its only PairSet is unreadable
- where: packages/font/src/outline/gposPairValue.ts:27 (isPairPos)
- scenario: Load a font with one GPOS kern lookup covering A, whose only PairSet offset points beyond GPOS, and a legacy AV pair worth -77. The header and the PairSet offset word fit, so isPairPos admits the subtable. Querying AV fails at the PairSet read and answers 0. The font should fall back to the legacy AV pair because it has no readable pair subtable. The PairSet-offset case in gposFallback.test.ts also expects null from the reader.
- evidence: read
- severity: medium
- size: function
- cause: validates the offset array without following its targets
- confidence: sure

## The legacy kern fixture writes unsorted pairs and zero search fields
- where: packages/font/src/outline/fontFiles.fixture.ts:174 (kernTable)
- scenario: kernTable.pbt.test.ts hands the builder randomly ordered glyph pairs. The builder preserves their order and leaves searchRange, entrySelector and rangeShift zero even for a single pair. opentype.js reads the fixture into a map, but a reader using the format's sorted-pair binary search cannot reliably find the same pairs. The fixture's valid-font cases therefore exercise malformed format 0 tables.
- evidence: read
- severity: low
- size: function
- cause: missing format 0 search metadata and ordering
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

<!-- done: 3 findings, files read: 11 -->
