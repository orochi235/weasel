## Local font registration collapses Avenir Heavy and Black into one slot
- where: packages/font/src/outline/localFonts.ts:62 (WEIGHT_WORDS)
- scenario: Enable local outlines with Avenir Heavy and Avenir Black installed. Both map to weight 900 with no qualifiers, so enumeration order decides which face supplies 900 and neither registers at Heavy's weight 800. A requested Black can draw Heavy outlines above the outline threshold.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one global weight mapping for family-specific style names
- confidence: likely

## Language-tagged English instance names lose to an earlier translation
- where: packages/font/src/outline/namedFace.ts:51 (nameRank)
- scenario: Open a variable font whose format 1 name table puts a Japanese instance subfamily record before its English record and identifies both with language tags. With a PostScript prefix but no explicit instance PostScript name, asking for the derived name with the English subfamily fails because both records receive rank 3 and the Japanese string supplies the suffix.
- evidence: read
- severity: low
- fix: packages/font/src/outline/nameTable.ts
- size: function
- cause: language-tag records are never resolved
- confidence: sure

## CFF2 outlines ignore cross-axis avar deltas that affect spacing
- where: packages/font/src/outline/opentypeParser.ts:207 (instancePath)
- scenario: Load a non-default named CFF2 instance in a font with an avar version 2 cross-axis delta that changes the weight coordinate. Advances and kerning use the adjusted position from openInstance. The CFF2 blend uses opentype.js 2.0.2's getNormalizedCoords, which sees the segment maps but ignores the cross-axis delta, so the glyph contour and its spacing describe different instances.
- evidence: read
- severity: low
- fix:
- size: design
- cause: separate normalization for CFF2 outlines and metrics
- confidence: sure

## A reused CFF2 parser can cache non-default outlines for the default face
- where: packages/font/src/outline/opentypeParser.ts:155 (createOutlineFace)
- scenario: A caller parses a CFF2 variable font with opentype.js, uses its variation manager to select Bold for a preview, and registers that already-parsed font with the same bytes. On the first draw of an unread glyph, opentype.js builds and caches its path at the current Bold setting. The registration promises the stored instance and returns its default advances. Resetting the variation manager after that first draw leaves the cached Bold path in use.
- evidence: read
- severity: low
- fix:
- size: function
- cause: lazy default path inherits caller-owned variation settings
- confidence: sure

## A machine-font retry keeps a failed local outline registration
- where: packages/font/src/outline/localFonts.ts:262 (registerLocalFontOutlines)
- scenario: Call enableMachineFontOutlines, then request a glyph whose FontData.blob() temporarily fails. Call enableMachineFontOutlines again while the earlier hold is active. The new query can return a working source, but the failed registration is shared and its load is never retried. The returned families still include the font.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sharing checks ownership and ignores load status
- confidence: sure

## Name records can read directory bytes as their strings
- where: packages/font/src/outline/nameTable.ts:32 (nameRecords)
- scenario: Open a collection with a stale name-table storage offset pointing inside the name-record directory. A name ID 6 record can pass the end-of-table check and decode directory bytes as a nonempty PostScript name. Collection matching then uses metadata bytes as the member's name instead of treating the damaged name as unreadable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: string storage start is unchecked against the directory boundary
- confidence: sure

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/nameTable.ts
packages/font/src/outline/namedFace.ts
packages/font/src/outline/opentypeParser.ts
packages/font/src/outline/outlineDom.ts

<!-- done: 6 findings, files read: 5 -->
