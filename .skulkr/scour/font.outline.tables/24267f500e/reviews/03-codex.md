## Rewriting a relative moveto can consume its implicit lineto
- where: packages/font/src/outline/closeContours.ts:29 (closeContours)
- scenario: A custom OutlineParser returns valid compact SVG path data `M0 0L1 .8m2 .2.5 1`. The second contour starts at (3,1) and has a relative line by (0.5,1). Rewriting the move emits `M0 0L1 .8Zm3 1.5 1Z`, which changes the moveto and leaves an incomplete implicit lineto.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing delimiter after the rewritten coordinate pair
- confidence: sure

## Reusing the same bytes for two fixture resources makes both references point to the last copy
- where: packages/font/src/outline/fontFiles.fixture.ts:83 (dataFork)
- scenario: A collection test adds the same tinyFont result as two sfnt resources to model two entries with identical contents. The fixture copies both payloads but the map uses the second offset for both, so sfntResources rejects it as overlapping instead of finding two independent resources.
- evidence: read
- severity: low
- fix:
- size: function
- cause: offsets keyed by payload identity
- confidence: sure

## Overlapping Private DICTs can make the CFF check repeatedly scan the same bytes
- where: packages/font/src/outline/cffCheck.ts:103 (checkPrivate)
- scenario: An imported damaged CID font has many FDArray items whose Private DICT ranges share a start and have distinct sizes ending on DICT operator boundaries. Each scan parses the shared body again, while the INDEX item budget only charges the FDArray count. Work can grow quadratically in the table size before the parser even runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dictionary byte work is unbudgeted
- confidence: sure

## A truncated GPOS list bypasses the parse work budget
- where: packages/font/src/outline/gposKerning.ts:67 (readPairKerning)
- scenario: A damaged font has many kern records pointing to one feature whose lookup count runs just past the available bytes. Each record reads and allocates the long available prefix before the last read throws. The catch skips both spending and caching, so loading repeats that work for every alias instead of skipping the invalid list once. The same ordering leaves the LangSys feature reads and Script language-record reads uncharged on truncation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: work charged only after an entire list is read
- confidence: sure

## Aliased GPOS lookups can multiply pair evaluation work after passing the budget
- where: packages/font/src/outline/gposKerning.ts:84 (readPairKerning)
- scenario: An imported damaged font lists thousands of distinct lookup indexes that all reference the same lookup body, which itself lists thousands of PairPos subtables. Setup spends once for the shared body, but a new glyph pair that misses those subtables walks the whole list for every index. The pair memo only helps after that pair has already incurred the nested scan.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: budget counts unique lookup bodies and evaluation counts references
- confidence: sure

## GPOS offsets can read unrelated font tables as kerning
- where: packages/font/src/outline/gposKerning.ts:272 (tableOffset)
- scenario: An imported font has an extension PairPos offset that leaves GPOS and lands on PairPos-shaped bytes in a following table. The bounds checks use the whole sfnt, allowing the unrelated bytes to supply a pair adjustment to layout instead of skipping the damaged subtable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: discarded GPOS table length
- confidence: sure

## Named instances ignore GPOS feature substitutions
- where: packages/font/src/outline/gposKerning.ts:54 (readPairKerning)
- scenario: A variable font uses GPOS 1.1 FeatureVariations to swap its kern lookup above a weight threshold. Selecting a named weight instance above that threshold still uses the base feature's lookup indexes. Applying GDEF value deltas to those records cannot select the replacement pairs.
- evidence: read
- severity: low
- fix: packages/font/src/outline/opentypeParser.ts
- size: design
- cause: feature selection never sees normalized instance coordinates
- confidence: sure

## A data fork with padding before its resource map is missed
- where: packages/font/src/outline/dataFork.ts:39 (isDataForkFont)
- scenario: An imported dfont has an independently addressed resource map after a padding gap following its data segment. Both ranges lie inside the file and sfntResources can follow them, but detection requires the data segment to end exactly where the map starts, preventing collection extraction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: header check requires contiguous segments
- confidence: likely

## Resource overlap checks leave out the length words
- where: packages/font/src/outline/dataFork.ts:94 (sfntResources)
- scenario: A damaged fork has a second sfnt reference whose length word occupies the last four bytes of the first resource's payload. Its payload starts exactly at the first payload's end, so both slices are returned even though the two resource records overlap and should be rejected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overlap comparison starts after the length prefix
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

<!-- done: 9 findings, files read: 9 -->
