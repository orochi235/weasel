## A retained unregister callback keeps a retired font and its glyph cache alive
- where: packages/font/src/outline/outlineRegistry.ts:187 (registerOutlineFace)
- scenario: Keep the callbacks returned by registerFontOutlines in a mounted font manager and replace registrations as imported fonts change. Each old callback still captures its entire FaceSlot after replacement or release, including the original buffer or Blob, parsed face, and up to 8192 cached paths. The callbacks can still implement idempotent release using a lightweight registration identity.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release captures the full face state
- confidence: sure

## An instance cut can keep a variable color glyph's unresolved deltas
- where: packages/font/src/outline/variation/staticFont.ts:20 (DROPPED)
- scenario: Embed a named non-default instance of a TrueType variable COLR v1 font whose paint, such as gradient placement, depends on a variation axis. The cut removes fvar and leaves COLR's variable paint records untouched. The result cannot resolve those paints at the named instance, although staticFont promises a static font at those coordinates.
- evidence: read
- severity: low
- fix: packages/font/src/outline/faceEmbedding.ts
- size: design
- cause: cut eligibility checks only outline and metric tables
- confidence: sure

## Required variation substitutions run features belonging to other scripts and languages
- where: packages/font/src/outline/variation/requiredSubstitution.ts:59 (readRequired)
- scenario: A multilingual variable font has separate rvrn feature records for Latin and Cyrillic, with overlapping coverage for a shared punctuation glyph. The face collects both sets of lookups and applies them to the glyph in global order. A browser shaper activates only the feature referenced by the run's LangSys, so switching from browser rendering to outlines can change the punctuation glyph, its advance and its kerning.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/opentypeParser.ts
- size: design
- cause: feature selection bypasses ScriptList and LangSys
- confidence: sure

## Required variation substitutions ignore lookup filtering flags
- where: packages/font/src/outline/variation/requiredSubstitution.ts:91 (singleSubtables)
- scenario: A required SingleSubst lookup covers a combining mark but has IgnoreMarks set and GDEF classifies that glyph as a mark. The outline face substitutes the mark anyway. Shaping skips it, so the glyph can change across rendering tiers. The same applies to the mark filtering sets and attachment classes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: lookup flags are discarded
- confidence: sure

## Cutting a font drops ppem adjustments in mixed GPOS columns
- where: packages/font/src/outline/variation/staticLayout.ts:69 (settledFormat)
- scenario: A GPOS advance-device column without an explicit advance field contains a VariationIndex for one pair and a Device table for another. Converting the column to a design-unit advance preserves the first pair's instance delta and turns the second pair's ppem adjustment into zero. A consumer rendering the cut at a ppem covered by the Device table gets different spacing than the source instance.
- evidence: read
- severity: low
- fix:
- size: design
- cause: in-place rewrite cannot retain both value and device fields
- confidence: sure

## A damaged glyph variation record can borrow delta bytes from the next glyph
- where: packages/font/src/outline/variation/tupleVariations.ts:176 (gvarReader)
- scenario: Load a font whose gvar data for one glyph was shortened so an applying tuple's packed deltas reach the next glyph's record. The reader checks that the two loca-style gvar offsets increase and then decodes against the whole table. It can move the first glyph with the following glyph's bytes instead of using the default outline as promised for damaged glyph variation data.
- evidence: read
- severity: low
- fix:
- size: function
- cause: glyph record and tuple ends do not bound their readers
- confidence: sure

## A damaged loca end offset is treated as the end of a valid glyph
- where: packages/font/src/outline/variation/glyf.ts:75 (readGlyphs)
- scenario: A font's matching loca entry claims that a glyph ends beyond the glyf table, while enough bytes remain inside glyf to decode a record. The reader clips the end and returns the decoded record and bounds. The instance cutter can emit this glyph despite its documented behavior of emptying unreadable records.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clamped record end masks an invalid location
- confidence: sure

## Header-only zero-contour TrueType glyphs are rejected
- where: packages/font/src/outline/variation/glyf.ts:94 (parseSimple)
- scenario: A variable TrueType font stores a space with a zero-contour glyf header and omits the optional body. The parser reads an instruction length at byte 10, returns null and skips that glyph's gvar phantom points. In a font without HVAR whose space width varies through the phantoms, both the outline face and the cut font keep the default space width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: instruction length is assumed to exist on zero-contour records
- confidence: sure

## Cutting a font gives zero-contour glyphs a vote in the bounding boxes and metric extrema
- where: packages/font/src/outline/variation/staticFont.ts:67 (staticFont), packages/font/src/outline/variation/staticFont.ts:125 (setGlyphs)
- scenario: A space is encoded as a zero-contour glyph with an explicit zero instruction length. Its glyph kind is simple and outlineOf returns zero points. The cut includes its zero bounds in head and its bearing in hhea and vhea extrema, even though these computations exclude contourless glyphs. For example, a space with a zero left side bearing becomes the reported minimum in a font whose drawn glyph bearings are all positive.
- evidence: read
- severity: low
- fix:
- size: function
- cause: record kind is used as a proxy for outline presence
- confidence: sure

## Static instances retain the base font's style names and bold flags
- where: packages/font/src/outline/variation/staticFont.ts:161 (setFields), packages/font/src/outline/variation/staticFont.ts:201 (renamed)
- scenario: Cut a named Bold instance from a Regular variable TrueType font. The output has weight class 700 and the requested PostScript name, yet carries the Regular name records and regular selection flag and lacks the bold macStyle and selection flags. Consumers that identify or group faces through these records can present the result as Regular or collide with the base face.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/variation/fontInstance.ts, packages/font/src/outline/namedFace.ts
- size: design
- cause: only the numeric weight and PostScript name are updated
- confidence: sure

## avar v2 evaluates cross-axis regions on coordinates that have not been quantized
- where: packages/font/src/outline/variation/coordinates.ts:81 (readAvar)
- scenario: Select a named instance whose first axis falls within half an F2DOT14 unit of a cross-axis region peak. avar v2 uses the segment-mapped F2DOT14 coordinate and rounds the store delta before adding it. The reader evaluates the region using the fractional coordinate and rounds only the final sum. It can move a coordinate by a different number of units and choose a different GSUB or GPOS conditional feature at an inclusive boundary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: quantization deferred until after cross-axis mapping
- confidence: likely

## CFF2 outlines ignore the top dictionary's font matrix
- where: packages/font/src/outline/variation/cff2Outline.ts:63 (cff2Outlines)
- scenario: Load a CFF2 font with a non-default FontMatrix that scales or translates charstring coordinates relative to the em. The outline path just multiplies the raw coordinates by the caller's scale and flips y. The path therefore misses the matrix transform that a CFF2 rasterizer uses while layout keeps the original SFNT advances.
- evidence: read
- severity: low
- fix: packages/font/src/outline/cffCheck.ts
- size: function
- cause: glyph drawing uses head units per em alone
- confidence: likely

## WOFF tables with an impossible stored length are accepted
- where: packages/font/src/outline/woff.ts:34 (sfntFromWoff)
- scenario: A damaged WOFF download says a table's compressed length exceeds its original length. WOFF 1 requires the lengths to be equal for raw data and the compressed length to be smaller otherwise. The converter silently takes only origLength bytes and rewrites them as a valid checksummed SFNT table, which can make the outline parser accept the malformed wrapper.
- evidence: read
- severity: low
- fix:
- size: line
- cause: invalid length ordering treated as uncompressed storage
- confidence: sure

## Static cutting can return a font whose only GPOS variation adjustments were discarded
- where: packages/font/src/outline/variation/staticFont.ts:91 (staticFont), packages/font/src/outline/variation/staticLayout.ts:259 (settleGdef)
- scenario: A font has valid GPOS VariationIndex references and a GDEF variation store, but a different GPOS subtable exhausts the settlement work budget before the later lookups are reached. The cut still removes the GDEF store and retains those unprocessed VariationIndex references. A shaping consumer of the rewritten font cannot get those positioning deltas. The cut should fail or remove unresolved references consistently when settlement is incomplete.
- evidence: read
- severity: low
- fix:
- size: function
- cause: partial settlement is indistinguishable from a complete rewrite
- confidence: sure

## Shared GPOS pair sets can be rewritten under one subtable's format only
- where: packages/font/src/outline/variation/staticLayout.ts:173 (pairRanges)
- scenario: Two PairPos format 1 subtables share a PairSet containing an advance VariationIndex and no explicit advance. Settling the first subtable converts the shared field to a signed advance and updates its ValueFormat. Settling the second skips the already visited PairSet, so its header still interprets the same field as a device offset. The cut loses the adjustment in the second subtable and can hand a shaping engine a bogus offset.
- evidence: read
- severity: low
- fix:
- size: design
- cause: deduplication skips dependent format updates
- confidence: sure

## Shared CFF2 Private DICT and local subroutine data can cause a valid font to be rejected
- where: packages/font/src/outline/variation/cff2Outline.ts:50 (cff2Outlines), packages/font/src/outline/variation/cff2Outline.ts:78 (fontDict)
- scenario: A multi-Font-DICT CFF2 font shares one Private DICT and its local subroutine INDEX. The structural check in cffCheck recognizes and charges shared ranges once. Building the actual outline reader reads and charges that same INDEX for every referring Font DICT. If those repeated counts pass the table byte budget, loading rejects the entire font even though the checked data is valid.
- evidence: read
- severity: low
- fix:
- size: function
- cause: outline reader lacks the checker's shared-index memoization
- confidence: sure

## The feature-parameter fallback can leave a static font dependent on FeatureVariations
- where: packages/font/src/outline/variation/featureVariations.ts:33 (withFeaturesAt)
- scenario: Cut a variable font whose matched substitution changes a feature and whose feature list has a feature-parameter table, such as a stylistic set with UI labels. Rebuilding the feature list is declined, so the cut retains the original feature and makes the variation record unconditional. A static font consumer that uses the base FeatureList and only consults FeatureVariations when processing a variable font sees the original feature at every setting.
- evidence: read
- severity: low
- fix:
- size: design
- cause: static fallback still requires variation-aware feature selection
- confidence: likely

## Files read

packages/font/src/outline/outlineRegistry.ts
packages/font/src/outline/readOutlineSource.ts
packages/font/src/outline/sfnt.ts
packages/font/src/outline/tag.ts
packages/font/src/outline/variation/advances.ts
packages/font/src/outline/variation/cff2Charstring.ts
packages/font/src/outline/variation/cff2Outline.ts
packages/font/src/outline/variation/coordinates.ts
packages/font/src/outline/variation/featureSubstitution.ts
packages/font/src/outline/variation/featureVariations.ts
packages/font/src/outline/variation/fontInstance.ts
packages/font/src/outline/variation/glyf.ts
packages/font/src/outline/variation/glyfInstance.ts
packages/font/src/outline/variation/glyphOutline.ts
packages/font/src/outline/variation/inRange.ts
packages/font/src/outline/variation/itemVariationStore.ts
packages/font/src/outline/variation/metricDeltas.ts
packages/font/src/outline/variation/requiredSubstitution.ts
packages/font/src/outline/variation/staticFont.ts
packages/font/src/outline/variation/staticLayout.ts
packages/font/src/outline/variation/tupleVariations.ts
packages/font/src/outline/woff.ts
packages/font/src/outline/writeSfnt.ts
packages/font/src/outline/writtenFont.fixture.ts

<!-- done: 17 findings, files read: 24 -->
