## A new machine-font request shares a permanently failed face
- where: packages/font/src/outline/localFonts.ts:262 (registerLocalFontOutlines)
- scenario: A machine-font consumer holds a face whose lazy FontData.blob() read fails. While it is still mounted, another consumer requests the same installed family after the file becomes readable again. The new request receives a hold on the failed slot, so both consumers keep falling back for as long as either holds it. A fresh query can supply a new lazy source and transfer both holds to that registration.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/localFonts.ts
- size: line
- cause: sharing ignores the slot's terminal failed status
- confidence: sure

## The kept count includes a variant removed before registration finishes
- where: packages/font/src/outline/localFonts.ts:258 (registerLocalFontOutlines)
- scenario: An app has registered A Regular. Request local A Regular and A Bold without replace. Regular is initially kept, then the glyph-ready subscriber for Bold unregisters Regular. The call reports kept: 1 although the app variant no longer exists and the installed Regular was never registered. The count should reflect the retained app registrations when the request returns, just as faces reflects the surviving new registrations.
- evidence: read
- severity: low
- fix: packages/font/src/outline/localFonts.ts
- size: function
- cause: kept is counted before synchronous subscriber mutations
- confidence: sure

## A name string can be read from the name table's record directory
- where: packages/font/src/outline/nameTable.ts:30 (nameRecords)
- scenario: Open an installed font collection whose name table has a damaged string-storage offset pointing into its record directory. A record can pass the end-of-table check and decode directory fields as its name. In particular, a bogus first ID 6 can hide a later usable PostScript name and prevent selection of the installed member. The reader should discard strings that start inside the directory.
- evidence: read
- severity: low
- fix: packages/font/src/outline/nameTable.ts
- size: function
- cause: bounds check omits the start of string storage
- confidence: sure

## Tagged English instance names can lose to localized records
- where: packages/font/src/outline/namedFace.ts:51 (nameRank)
- scenario: Select a named instance lacking an explicit PostScript name from a font with a version 1 name table. Its Windows English subfamily “Bold” is tagged en-US through the language-tag records, and a lower-numbered Windows locale supplies “Fett” under the same ID. nameRank ties the two records, so the file's German-first order derives Family-Fett and a request for Family-Bold fails. The English record should win as it does with numeric English language IDs.
- evidence: read
- severity: low
- fix: packages/font/src/outline/nameTable.ts, packages/font/src/outline/namedFace.ts
- size: function
- cause: language-tag records are never resolved
- confidence: sure

## Named CFF2 instances draw at the wrong scale when the font em differs from 1000
- where: packages/font/src/outline/opentypeParser.ts:207 (instancePath)
- scenario: Open a non-default named instance of a CFF2 font built at 2048 units per em. opentype.js sets unitsPerEm on the initially loaded path, but getTransform builds the blended glyph with a new path that lacks it. getPath falls back to dividing coordinates by 1000 while advanceOf divides by 2048. Outlines are about twice as large as their layout advances. The transformed path should use the same font em as the metrics and stored outline.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/opentypeParser.ts
- size: line
- cause: blended path loses the font's units per em
- confidence: sure

## CFF2 outlines ignore avar 2 cross-axis adjustments that their advances apply
- where: packages/font/src/outline/opentypeParser.ts:207 (instancePath)
- scenario: Select a named CFF2 instance in which an avar 2 cross-axis delta moves the normalized width coordinate. The kit's advance and kerning readers use the adjusted coordinate, while opentype.js 2.0.2 applies only the segment maps when blending outlines. The outline can be drawn at a different width coordinate from its metrics. Both paths should use the same effective coordinates.
- evidence: read
- severity: low
- fix: packages/font/src/outline/opentypeParser.ts
- size: design
- cause: outline and metric readers normalize independently
- confidence: sure

## A static CFF2 font without a variation store loses all glyph outlines
- where: packages/font/src/outline/opentypeParser.ts:184 (emPath)
- scenario: Register a static OTF exported with CFF2 outlines and no blends, such as a fully instanced font retaining CFF2. It can pass checkCff and register as ready, but the pinned opener's lazy charstring reader dereferences _vstore.itemVariationStore for every CFF2 glyph even though the optional store is absent. Every outline request throws, including ordinary Latin glyphs. An unblended CFF2 program should draw without a variation store.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/opentypeParser.ts, packages/font/package.json
- size: design
- cause: CFF2 decoder assumes the optional variation store exists
- confidence: sure

## Drawing a CFF glyph can change its reported advance
- where: packages/font/src/outline/opentypeParser.ts:169 (advanceWidthOf)
- scenario: Register a CFF OpenType font whose hmtx width disagrees with an explicit width in one glyph's CFF charstring, as can happen after a metrics-only font edit. Measure that character, draw it, then measure it again. opentype.js first supplies hmtx and then overwrites glyph.advanceWidth while drawing the charstring, so the answers differ. OpenType layout should keep the hmtx advance in both call orders.
- evidence: read
- severity: low
- fix: packages/font/src/outline/opentypeParser.ts
- size: function
- cause: static advances read mutable glyph metrics
- confidence: sure

## A fresh local-font query can keep drawing an older installed face
- where: packages/font/src/outline/localFonts.ts:262 (registerLocalFontOutlines)
- scenario: A machine-font consumer holds Hiragino Sans at weight 100 with W0 as the only available face in that slot. With W1 now enabled in the system, a second consumer requests outlines and chooseFaces selects W1, as its qualifier rules intend. The slot still carries W0 and the new request simply retains it. The existing requests can share the replacement, but the newly selected W1 should supply the outlines.
- evidence: read
- severity: low
- fix: packages/font/src/outline/localFonts.ts
- size: function
- cause: sharing compares the CSS slot without comparing the selected source
- confidence: sure

## Named instance outlines ignore required glyph substitutions at their axis coordinates
- where: packages/font/src/outline/opentypeParser.ts:125 (createOutlineFace)
- scenario: Open the repository's WeaselFixture-Bold instance and render a period. gen-variable-fixture.py activates a required rvrn substitution from period to acute at the Bold coordinate, and the instance's embedded GSUB retains that lookup. The canvas outline and advance still use the period's cmap glyph because every lookup starts from the unmodified cmap. A shaped display of the instance's embedded font applies the substitution, so it shows a different glyph for the same character.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/opentypeParser.ts
- size: design
- cause: the outline path never applies the instance's required single-glyph substitutions
- confidence: sure

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/nameTable.ts
packages/font/src/outline/namedFace.ts
packages/font/src/outline/opentypeParser.ts
packages/font/src/outline/outlineDom.ts

<!-- done: 10 findings, files read: 5 -->
