## A cmap can declare a length beyond the end of its table and pass validation
- where: packages/font/src/outline/cmapCheck.ts:35 (subtableEnd)
- scenario: A truncated Windows Unicode format 12 cmap ends after its last complete group, with its declared length still extending into missing bytes. The clamp makes that length indistinguishable from a valid length and the group check accepts the table. The validator should reject a subtable whose declared extent leaves the cmap.
- evidence: read
- severity: low
- size: line
- cause: clamped declared length
- confidence: sure

## A resource header with no map is identified as a Datafork font
- where: packages/font/src/outline/dataFork.ts:39 (isDataForkFont)
- scenario: A caller checks a truncated .dfont whose 16-byte header still puts both sections at byte 16 and declares zero lengths. The predicate returns true even though a resource map must at least contain its header and a type count. The same bytes immediately fail resource enumeration.
- evidence: read
- severity: low
- size: line
- cause: missing minimum map size
- confidence: sure

## The Datafork fixture omits the file header copy from its resource map
- where: packages/font/src/outline/fontFiles.fixture.ts:149 (dataFork)
- scenario: The single-face fixture produced in dataFork.test.ts leaves the first 16 bytes of the resource map zeroed. A resource-fork reader that checks the map’s required copy of the file header rejects the fixture even though the fixture is meant to represent an intact fork.
- evidence: read
- severity: low
- size: line
- cause: resource map header copy omitted
- confidence: sure

## An empty Latin kerning feature is discarded when another script has kerning
- where: packages/font/src/outline/gposKerning.ts:163 (lookupIndexSets)
- scenario: A variable font's feature substitution replaces the Latin default kern feature with a feature containing zero lookups, while a DFLT feature still has an AV adjustment. The empty Latin set is dropped, so the next usable set adjusts AV even though the selected feature turned kerning off.
- evidence: read
- severity: medium
- size: design
- cause: discarded explicit kerning disable
- confidence: sure

## An unsupported extension positioning format is interpreted as format 1
- where: packages/font/src/outline/gposKerning.ts:281 (pairSubtables)
- scenario: An OTF whose extension format word is damaged to zero can still carry its original inner type and pair offset. The reader applies the adjustment from that invalid header and suppresses the legacy kern fallback. Only format 1 defines the fields being read here.
- evidence: read
- severity: low
- size: line
- cause: unchecked extension format
- confidence: sure

## Script-specific GPOS fixtures hard-code the length of the first pair subtable
- where: packages/font/src/outline/gposTable.fixture.ts:62 (perScriptKern), packages/font/src/outline/gposTable.fixture.ts:84 (latnWithLanguage)
- scenario: A test uses the fixture with a valid first PairPos containing two pair records and a second lookup containing one. The fixtures point the second lookup to 24 bytes after the first subtable's start, which now lands inside the first subtable. The second lookup should point to the bytes appended after the supplied first subtable.
- evidence: read
- severity: low
- size: line
- cause: fixed offset for variable-length subtable
- confidence: sure

## A shortened FDSelect range passes preflight and fails during glyph drawing
- where: packages/font/src/outline/cffCheck.ts:119 (readFdSelect)
- scenario: A CFF2 face maps A to glyph 2 of three and has a format 3 FDSelect with one range starting at glyph 0. If its sentinel is damaged from 3 to 2, all bytes still fit and the checker accepts the font. The outline reader later finds no Font DICT for A and throws. The FDSelect check should reject the range list because it fails to cover every glyph.
- evidence: read
- severity: medium
- size: function
- cause: FDSelect bounds checked without coverage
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
