## An Extra Light face abbreviated XLight is registered at Light weight
- where: packages/font/src/outline/localFonts.ts:95 (weightOf)
- scenario: The Local Font Access style "XLight", already represented in the local-font tests, hits the generic light substring and takes the 300 slot. It should take 200. If the family also exposes "Light", the two faces collide and can leave one weight unavailable or put the XLight outlines in the Light slot.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/localFonts.test.ts
- size: function
- cause: the abbreviated extra-weight prefix is not recognized
- confidence: sure

## A fresh machine-font request shares an outline registration that already failed
- where: packages/font/src/outline/localFonts.ts:262 (registerLocalFontOutlines)
- scenario: Enable machine-font outlines, request a glyph, and let the local blob read fail. Enable outlines again while the first request is held, after the browser can read the installed face again. The second query returns a fresh FontData object, but the share branch keeps the failed slot. The registry returns its settled failed status without calling the new blob thunk, so the retry cannot restore outlines.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/localFonts.test.ts
- size: function
- cause: sharing checks ownership without checking load status
- confidence: sure

## English language tags in format 1 name tables do not help resolve a named instance
- where: packages/font/src/outline/namedFace.ts:51 (nameRank)
- scenario: A variable font without an explicit instance PostScript name has a French subfamily record followed by its English "Bold" record, both Windows Unicode records using format 1 language-tag IDs. Both get rank 3, so only the French subfamily contributes derived aliases and a request for the English family-prefix plus "-Bold" rejects. An English format 1 record should receive the same language preference as a numeric English record.
- evidence: read
- severity: low
- fix: packages/font/src/outline/nameTable.ts
- size: function
- cause: language-tag IDs are excluded from English detection and never resolved
- confidence: sure

## Name records with strings pointing into the record headers are accepted
- where: packages/font/src/outline/nameTable.ts:25 (nameRecords)
- scenario: A font with a damaged name table sets its string-storage offset to zero. An early name ID 6 record with an in-bounds offset into the record array decodes header bytes as a nonempty name. The collection member reader can take that bogus name ahead of a later intact name record, so a lookup for the intact PostScript name misses. A string should be required to lie in the table's string storage after the metadata.
- evidence: read
- severity: low
- fix: packages/font/src/outline/nameTable.ts
- size: function
- cause: only the upper bound of the string range is checked
- confidence: sure

## Named CFF2 outlines use a 1000-unit em even when the font declares another scale
- where: packages/font/src/outline/opentypeParser.ts:207 (instancePath)
- scenario: Draw a nondefault CFF2 instance of a 2048-units-per-em font. opentype.js attaches the font's unitsPerEm to the lazy original path, but getTransform creates a new path through getBlendPath without attaching it. The subsequent getPath call falls back to 1000, making the glyph about twice its proper size while the advance still divides by 2048. The CFF2 fixture uses 1000 and therefore cannot expose the mismatch.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/variableInstance.test.ts
- size: line
- cause: transformed CFF2 path loses its units-per-em metadata
- confidence: sure

## CFF2 outlines omit avar 2 cross-axis corrections that their advances use
- where: packages/font/src/outline/opentypeParser.ts:207 (instancePath)
- scenario: Open a named CFF2 instance with an avar version 2 cross-axis adjustment that moves a coordinate into a blend region. The face's own normalizedCoordinates applies the adjustment for advances and kerning, while getTransform normalizes the raw coordinates again using opentype.js, whose avar reader only keeps the segment maps. The resulting paths can be taken from a different instance than the spacing.
- evidence: read
- severity: low
- fix: packages/font/src/outline/variableInstance.test.ts
- size: design
- cause: outlines and metrics use different coordinate normalization
- confidence: sure

## A CFF2 axis at its default can activate maximum-axis deltas in another named instance
- where: packages/font/src/outline/opentypeParser.ts:207 (instancePath)
- scenario: Draw a two-axis CFF2 instance that moves width but leaves weight at its default, with the weight axis's default equal to its maximum. opentype.js's positive normalization branch divides epsilon by epsilon, yielding 1 for weight. Blend regions that require a positive weight coordinate can then change the outline even though weight is unchanged and the face's own normalization supplies 0 for its metrics.
- evidence: read
- severity: low
- fix: packages/font/src/outline/variableInstance.test.ts
- size: design
- cause: delegated normalization maps a collapsed axis half to 1
- confidence: sure

## A pre-parsed CFF2 font can draw its currently selected instance as the stored default
- where: packages/font/src/outline/opentypeParser.ts:155 (createOutlineFace)
- scenario: Parse a CFF2 variable font, select Bold via its opentype.js variation manager, then register the same parsed object and bytes and draw an uncached glyph from the default face. The lazy CFF path reads the font object's active variation, so the default face draws Bold with default advances and no explicit Bold request. Previously cached glyph paths can still reflect the instance active when they were first loaded.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/parsedFont.test.ts
- size: function
- cause: the default CFF2 path inherits shared mutable variation state
- confidence: sure

## A CFF2 face without an outline variation store loads but cannot draw glyphs
- where: packages/font/src/outline/opentypeParser.ts:155 (createOutlineFace)
- scenario: Register a CFF2 font with fixed charstrings and no vstore, for example one that varies advance widths through HVAR alone. The parser returns a face, but loading the first glyph path enters opentype.js's CFF2 charstring reader, which unconditionally reads _vstore.itemVariationStore. Its exception prevents even ordinary letters using no blend operators from drawing.
- evidence: read
- severity: low
- fix: packages/font/src/outline/cffCheck.ts, packages/font/src/outline/variableInstance.test.ts
- size: function
- cause: delegated CFF2 drawing assumes an optional top-dictionary entry is present
- confidence: sure

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/nameTable.ts
packages/font/src/outline/namedFace.ts
packages/font/src/outline/opentypeParser.ts
packages/font/src/outline/outlineDom.ts
<!-- done: 9 findings, files read: 5 -->
