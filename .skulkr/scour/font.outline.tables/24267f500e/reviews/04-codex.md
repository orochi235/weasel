## Leading whitespace inserts a close command before the glyph's first moveto
- where: packages/font/src/outline/closeContours.ts:17 (closeContours)
- scenario: A custom OutlineParser returns valid SVG path data such as ` M0 0L1 0L1 1`. The first moveto is at index 1, so the normalizer treats the whitespace prefix as a previous open contour and returns ` ZM0 0L1 0L1 1Z`. SVG requires the first command to be a moveto. The normalizer should preserve the initial moveto and append only the closing command.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: first moveto recognized by byte position
- confidence: sure

## Font embedding can return null while a replacement registration is loading
- where: packages/font/src/outline/fontEmbedding.ts:13 (fontEmbedding)
- scenario: Start `fontEmbedding` for an already-ready face, then replace that variant synchronously using `registerFontOutlines` before the awaiting call resumes. The load promise has already resolved to ready for the old registration. The second lookup starts the replacement's load and returns null, so embedding fails even though the current registration can supply an embedding. The load and face lookup need to agree on the registration.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/outlineRegistry.ts
- size: design
- cause: ready status and face retrieved from different registrations
- confidence: sure

## Collection fixture places the second member and its tables at unaligned offsets
- where: packages/font/src/outline/fontFiles.fixture.ts:115 (collectionOf)
- scenario: The collection-name tests build a collection starting with `tinyFont('Probe-Regular')`, which is 59 bytes long. The first directory begins at 20, so the second starts at 79 and its name table at 107. SFNT tables in a TTC require four-byte alignment. The fixture passes the repository's reader while failing to model the aligned structure an external reader expects.
- evidence: read
- severity: low
- fix:
- size: function
- cause: collection members packed without alignment padding
- confidence: sure

## A truncated cmap glyph array passes the check and can map letters to unrelated glyphs
- where: packages/font/src/outline/cmapCheck.ts:25 (checkCmap)
- scenario: Load a font whose selected format 4 cmap has intact segment arrays but is missing the trailing glyph array entries for a segment with a nonzero idRangeOffset. The length and code-point checks pass without checking the segment's referenced glyph words. The subsequent parser receives the whole sfnt and can read adjacent bytes as glyph indices instead of rejecting the truncated subtable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment headers checked without bounding their referenced glyph data
- confidence: sure

## A feature variation that switches kerning off can bring legacy kerning back
- where: packages/font/src/outline/gposKerning.ts:107 (readPairKerning)
- scenario: A variable font carries a legacy AV pair for older readers and a default GPOS kern feature. A matching FeatureVariations record substitutes a feature with an empty lookup list at a named instance. The empty set makes the reader return null, so the outline parser applies the legacy AV value at that instance. The selected GPOS feature intentionally makes the adjustment zero there.
- evidence: read
- severity: low
- fix:
- size: function
- cause: explicit empty feature substitution treated as absent GPOS kerning
- confidence: likely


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

<!-- done: 5 findings, files read: 10 -->
