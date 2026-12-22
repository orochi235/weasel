## Closing a contour can consume an implicit lineto coordinate
- where: packages/font/src/outline/closeContours.ts:29 (closeContours)
- scenario: A custom OutlineParser returns compact SVG data `M0 0L1 0m1 0.0.5 1`. The second contour starts at (2,0) and has an implicit relative line by (0.5,1). Closing the first contour rewrites the relative move as `m2 0` and appends `.5 1` directly, producing `m2 0.5 1Z` with a displaced move and an incomplete line.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/closeContours.test.ts
- size: line
- cause: missing separator after rewritten coordinates
- confidence: sure

## A negative CFF charset or encoding selector passes the structural check
- where: packages/font/src/outline/cffCheck.ts:50 (checkCff)
- scenario: Opening a damaged CFF font whose Top DICT declares charset -1 passes the predefined-selector check, even though only 0 through 2 identify predefined charsets and -1 would fail the subsequent offset check. The guard should reject the invalid operand before handing the font to opentype.js.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing lower bound on predefined selectors
- confidence: sure

## CFF private dictionary validation can repeat work across overlapping ranges
- where: packages/font/src/outline/cffCheck.ts:105 (checkPrivate)
- scenario: A damaged CID-keyed font has many FDArray entries with different private dictionary lengths over the same long stretch of DICT bytes. Each range gets a new cache key, and readDict scans the shared bytes again. The INDEX budget charges the number of Font DICT entries but never the size of the private DICT walks, so opening the font can stall instead of rejecting the damaged table promptly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: byte scans omitted from work budget
- confidence: sure

## The cmap guard accepts groups that map outside Unicode
- where: packages/font/src/outline/cmapCheck.ts:38 (checkCmap)
- scenario: A damaged format 12 font maps a singleton at U+110000. Its group adds just one to the aggregate, so the guard passes it even though no Unicode scalar can reach that mapping. The group endpoints should be checked as well as the total.
- evidence: read
- severity: low
- fix:
- size: line
- cause: group cardinality checked without endpoint bounds
- confidence: sure

## Datafork overlap detection excludes the resource length words
- where: packages/font/src/outline/dataFork.ts:90 (sfntResources)
- scenario: In a damaged dfont, an sfnt reference points its length word into the last four bytes of another sfnt payload, and the second payload starts exactly where the first ends. The payload ranges are disjoint, so both resources pass even though their data records overlap. The overlap check should cover each entire record.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overlap ranges start after resource headers
- confidence: sure

## Reusing font bytes in the datafork fixture creates overlapping references
- where: packages/font/src/outline/fontFiles.fixture.ts:104 (dataFork)
- scenario: A collection test uses one Inter byte array for two sfnt resources to exercise duplicate faces. The fixture writes two records, then points both references at the second record because dataAt is keyed by byte-array identity. The reader rejects the fixture as overlapping before the test reaches face selection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resource offsets keyed by payload identity
- confidence: sure

## GPOS reads outside the GPOS table into neighboring tables
- where: packages/font/src/outline/gposKerning.ts:272 (tableOffset)
- scenario: A font loads with an invalid extension target outside its declared GPOS table but still inside the sfnt. The kerning reader can interpret neighboring table bytes as PairPos data and return a spurious adjustment instead of ignoring the invalid subtable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: GPOS directory length discarded
- confidence: sure

## GPOS kerning ignores lookup glyph filtering
- where: packages/font/src/outline/gposKerning.ts:231 (pairSubtables)
- scenario: In a font with IgnoreMarks on a class kerning lookup, a base glyph in coverage followed by a combining mark can be read as a pair against class zero and receive its adjustment. A shaper skips that mark for the lookup, so the base-mark pair should receive no adjustment from it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: lookup flags and GDEF glyph classes omitted
- confidence: sure

## Variable kerning never selects a FeatureVariations substitution
- where: packages/font/src/outline/gposKerning.ts:54 (readPairKerning)
- scenario: A variable font supplies alternate kern lookups for a weight range via GPOS 1.1 FeatureVariations. The outline face at a weight in that range still takes the base feature's lookups. Applying VariationIndex value deltas cannot substitute the alternate pairs.
- evidence: read
- severity: low
- fix: packages/font/src/outline/opentypeParser.ts
- size: design
- cause: feature resolution lacks instance coordinates
- confidence: sure

## GPOS parse budgeting leaves repeated lookup walks on each cache miss
- where: packages/font/src/outline/gposKerning.ts:84 (readPairKerning)
- scenario: When a damaged font aliases many lookup indices to one table with a long list of nonmatching pair subtables, construction walks the shared list once and stores it once per index in the set. The first measurement of an ordinary pair then rescans the list for every alias, and each different pair repeats that work despite the parser budget.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared subtable lists charged only during construction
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

<!-- done: 10 findings, files read: 9 -->
