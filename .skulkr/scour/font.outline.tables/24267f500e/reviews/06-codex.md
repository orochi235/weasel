## Collection fixtures can put member directories and tables at unaligned offsets
- where: packages/font/src/outline/fontFiles.fixture.ts:115 (collectionOf)
- scenario: The collection-names tests put `tinyFont('Probe-Regular')` first in a two-face collection. That font is 59 bytes, so the next directory begins at offset 79 and its name table at offset 107. TTC directories and sfnt tables require four-byte alignment. The permissive repository reader can pass the fixture while a reader enforcing alignment rejects it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: concatenation without padding
- confidence: sure

## Explicitly disabling GPOS kerning for a variable instance can revive legacy kerning
- where: packages/font/src/outline/gposKerning.ts:107 (readPairKerning)
- scenario: A variable font carries both GPOS and a legacy kern table with an AV pair. A matching FeatureVariations substitution replaces its only GPOS kern feature with a feature containing zero lookups. The reader returns null, and createOpenTypeParser falls back to the legacy AV adjustment. The named instance should have no adjustment because its selected GPOS feature explicitly disabled it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an empty substituted feature shares the missing-feature result
- confidence: sure

## A replacement font can be skipped while preparing its embedding
- where: packages/font/src/outline/fontEmbedding.ts:13 (fontEmbedding)
- scenario: With Regular already loaded, a caller starts its PDF embedding and synchronously replaces the registration with another embeddable Regular before the await resumes. The load status belongs to the old face, while outlineFace sees the new idle face, starts loading it, and returns null. The export falls back to paths even though awaiting the replacement can supply an embedding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: load status and face are read from separate registrations
- confidence: sure

## The cmap check reads beyond the selected subtable's declared length
- where: packages/font/src/outline/cmapCheck.ts:35 (checkCmap)
- scenario: A format 12 record declares a 16-byte subtable with one group, and other cmap data follows it. If the next 12 bytes happen to look like a Unicode group, the check accepts them as a mapping from the selected subtable. A group outside the subtable's declared length should make that subtable fail validation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounds use the containing table instead of the selected subtable
- confidence: sure

## The CFF2 check accepts a truncated FDSelect
- where: packages/font/src/outline/cffCheck.ts:75 (checkCff2)
- scenario: A CFF2 font with several glyphs has its format 0 FDSelect cut off immediately after the format byte. The offset itself is in bounds, so checkCff succeeds and passes the font to opentype.js. The structural check should reject the missing glyph-to-DICT entries before dispatching the font to the parser.
- evidence: read
- severity: low
- fix:
- size: function
- cause: FDSelect offset checked without its payload
- confidence: sure

## A truncated class pair record can mask a later valid kerning subtable
- where: packages/font/src/outline/gposPairValue.ts:59 (pairValue)
- scenario: A type 2 lookup has a class subtable whose coverage and class definitions match AV, but whose matrix is cut short before the pair's record. Its first value format contains only XPlacement. xAdvance returns zero without reading the record, so pairKerning stops and misses an AV XAdvance in the lookup's next valid subtable. The truncated record should count as absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: record validity depends on whether the requested field is present
- confidence: sure

## Outline precision documentation incorrectly says the path reader rejects exponents
- where: packages/font/src/outline/OutlineFace.ts:102 (OUTLINE_PRECISION)
- scenario: A custom OutlineParser author reading the precision comment is told that a coordinate like `1e-7` is split at `e`. The path tokenizer explicitly recognizes exponents, and `pathFromD('M1e-7 0L1 0Z')` reads that coordinate as one number. The precision comment should describe the current reader.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation predates exponent-aware tokenization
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

<!-- done: 7 findings, files read: 10 -->
