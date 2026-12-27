## CFF2 faces can fail to load when several Font DICTs share their local subroutines
- where: packages/font/src/outline/cffCheck.ts:131 (readIndex)
- scenario: A CFF2 font reuses a Private DICT and its Local Subr INDEX across several Font DICTs. The structural check counts that INDEX once, but the outline reader calls readIndex for each Font DICT with one shared budget. If that reused INDEX accounts for enough of the table, repeated charges exhaust the budget and reject the face after it passed the structural check.
- evidence: read
- severity: low
- fix: packages/font/src/outline/variation/cff2Outline.ts
- size: function
- cause: repeated charges for one shared INDEX
- confidence: sure

## The cmap check accepts segment and group arrays that extend past their own subtable
- where: packages/font/src/outline/cmapCheck.ts:26 (checkCmap)
- scenario: In a multi-encoding font, a format 4 or 12 subtable has a damaged count and a neighboring subtable follows it. If the count fits inside the outer cmap table, the checker reads the neighboring bytes as segments or groups and can approve the count. The selected subtable's declared length should bound those arrays.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounds use the enclosing table length
- confidence: sure

## Embedding can return a miss while the replacement face is loading
- where: packages/font/src/outline/fontEmbedding.ts:14 (fontEmbedding)
- scenario: Call fontEmbedding for a ready face, then synchronously register replacement bytes for the same variant before awaiting the result. The readiness promise represents the old face. The subsequent outlineFace call starts loading the replacement and returns null, so the embedding promise resolves before the current face has loaded, even if that load succeeds.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/outlineRegistry.ts
- size: function
- cause: readiness and face lookup use separate snapshots
- confidence: sure

## The collection fixture can write unaligned member directories and tables
- where: packages/font/src/outline/fontFiles.fixture.ts:115 (collectionOf)
- scenario: The collectionNames tests put tinyFont('Probe-Regular') before another member. The first tiny font is 59 bytes and starts at offset 20, so the second directory begins at offset 79 and its tables inherit that misalignment. The fixture is intended to represent a TTC, whose member directories and tables start on four-byte boundaries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no padding between concatenated faces
- confidence: sure

## A truncated resource map is reported as an empty font fork
- where: packages/font/src/outline/dataFork.ts:65 (sfntResources)
- scenario: Open a .dfont whose data segment is intact but whose resource map was truncated, with its declared length matching the remaining bytes. isDataForkFont recognizes the fork. If the shortened map omits the type-list pointer, sfntResources returns the same empty list as a complete map with no sfnt entries, so faceNamed reports that the fork contains no fonts instead of reporting truncation as it does for a missing entry or reference.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing map fields treated as an empty list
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

<!-- done: 5 findings, files read: 10 -->
