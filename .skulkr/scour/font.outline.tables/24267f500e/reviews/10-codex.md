## The second fixture lookup assumes the first PairPos subtable is 24 bytes
- where: packages/font/src/outline/gposTable.fixture.ts:62 (perScriptKern), packages/font/src/outline/gposTable.fixture.ts:84 (latnWithLanguage)
- scenario: Pass a format 1 default subtable with two PairValueRecords and a normal 24-byte second subtable. The fixture appends the second subtable after the actual default subtable but the second lookup still points 24 bytes into the default subtable. Tests using these helpers to vary pair counts then exercise a bad offset instead of the intended script or language behavior.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: hard-coded second subtable offset
- confidence: sure

## Cmap accepts a subtable whose declared length extends beyond its table
- where: packages/font/src/outline/cmapCheck.ts:35 (subtableEnd)
- scenario: A font has a complete format 12 group array but its subtable length was inflated by a damaged byte. Clamping the claimed end to the cmap table end lets the checker accept the font as long as the groups fit. The checker should reject the truncated declared subtable before passing the font to opentype.js.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: clamping a corrupt declared length
- confidence: sure

## CFF2 accepts an FDSelect that leaves mapped glyphs without a Font DICT
- where: packages/font/src/outline/cffCheck.ts:119 (readFdSelect)
- scenario: A format 3 FDSelect in a three-glyph CFF2 font has one range starting at 0 and a sentinel of 2. Its byte length passes the check, but the outline reader returns -1 for glyph 2. If the cmap maps a character to glyph 2, loading can succeed and drawing that character then throws. The structural check should reject a selector that fails to cover all three glyphs.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: FDSelect bounds check omits glyph coverage
- confidence: sure

## CFF2 accepts a variation-store offset without checking the store
- where: packages/font/src/outline/cffCheck.ts:135 (checkCff2)
- scenario: An otherwise complete CFF2 font has a vstore operand pointing at the final byte of the table. The offset check succeeds even though the two-byte VariationStore length cannot be read. The outline reader then fails at its item-store read. A store whose length was only shortened can also leave item-store reads using bytes outside that store because the reader takes the entire CFF2 view.
- evidence: read
- severity: low
- fix: packages/font/src/outline/variation/cff2Outline.ts
- size: function
- cause: only the VariationStore start is checked
- confidence: sure

## An empty Latin kern substitution can pick up kerning from DFLT
- where: packages/font/src/outline/gposKerning.ts:163 (lookupIndexSets)
- scenario: A font has separate latn and DFLT kern features for shared glyphs such as A and V. A named instance replaces only the latn feature with an empty lookup list. The empty list is discarded before pair selection, so A/V receives DFLT's adjustment even though the instance explicitly disables that pair's Latin kerning. The same empty substitution returns zero when the font has only latn.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: empty default LangSys lookup sets are discarded
- confidence: sure

## GPOS parses an unknown extension format as a PairPos extension
- where: packages/font/src/outline/gposKerning.ts:279 (pairSubtables)
- scenario: A font's type 9 lookup has a damaged extension format word of 2 but retains a type 2 inner lookup and a readable PairPos offset. The font still applies that pair's kerning because the reader only checks the extension's byte length. It should skip the unsupported extension format.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: extension format word is never checked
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

<!-- done: 6 findings, files read: 11 -->
