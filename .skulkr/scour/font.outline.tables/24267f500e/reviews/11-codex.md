## A cmap shorter than its header passes the preflight
- where: packages/font/src/outline/cmapCheck.ts:81 (pickedSubtable)
- scenario: A font with a three-byte cmap payload passes the preflight as though it had no eligible encoding record. The downstream parser still reads the encoding count at byte 2, which requires four bytes and can read one byte from padding or the following sfnt table. The preflight should reject the incomplete header.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truncated header treated as a missing subtable
- confidence: sure

## A cmap subtable can declare a length past the containing table
- where: packages/font/src/outline/cmapCheck.ts:35 (subtableEnd)
- scenario: A font's final format 12 subtable contains its complete header and one complete group, but a damaged length word declares another 12 bytes beyond the cmap table. The preflight accepts it by clamping the declared end to the available bytes. It should reject the truncated subtable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: declared length silently clamped
- confidence: sure

## CFF2 preflight accepts a truncated variation store
- where: packages/font/src/outline/cffCheck.ts:136 (checkCff2)
- scenario: A CFF2 font has a valid CharStrings INDEX and FDArray, but its variation-store offset lands on the final byte of the CFF2 table. The offset check passes although the two-byte VariationStore length field is already cut off. The default parser proceeds to opentype.js before the repo's own CFF2 reader can diagnose the store.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validates the store's start only
- confidence: sure

## CFF FDSelect preflight accepts ranges that leave glyphs without a Font DICT
- where: packages/font/src/outline/cffCheck.ts:118 (readFdSelect)
- scenario: A CFF2 font's format 3 FDSelect has one complete range starting at glyph 0, but its sentinel is one less than the CharStrings count. Preflight and the repo's CFF2 face construction accept the range table. If the face loads, drawing its last glyph fails because no range covers it. The preflight should reject the inconsistent sentinel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: range bounds checked only against byte length
- confidence: sure

## A PairPos format 1 subtable can lose a complete pair when a later record is truncated
- where: packages/font/src/outline/gposPairValue.ts:57 (pairValue)
- scenario: A font has a PairSet with one complete A/V record followed by two records lost to truncation, while its pair count still reads three. The binary search starts at the missing second record, throws into the caller's range guard, and drops the complete A/V adjustment. The reader's per-pair contract treats the records that run off the table as absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: binary search uses the declared count without bounding it by complete records
- confidence: sure

## GPOS accepts an extension subtable whose format is unsupported
- where: packages/font/src/outline/gposKerning.ts:280 (pairSubtables)
- scenario: In a font with legacy A/V kerning and one GPOS kerning extension, the extension's format word is damaged from 1 to 2. The reader still interprets the remaining bytes using the format 1 layout and can apply its adjustment instead of discarding the unreadable subtable and allowing legacy fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: extension format field ignored
- confidence: sure

## The per-script GPOS fixtures mispoint the second lookup when the first subtable changes size
- where: packages/font/src/outline/gposTable.fixture.ts:49 (perScriptKern, latnWithLanguage)
- scenario: A test supplies a two-pair format 1 subtable as the first argument and a one-pair subtable as the second. The extra pair adds four bytes, but each fixture still places the second lookup's target at the original fixed offset. The reader sees bytes from the first subtable instead of the second PairPos header. Compute the second offset from the supplied first subtable's length.
- evidence: read
- severity: low
- fix:
- size: line
- cause: second subtable offset hard-coded for a 24-byte first subtable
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
