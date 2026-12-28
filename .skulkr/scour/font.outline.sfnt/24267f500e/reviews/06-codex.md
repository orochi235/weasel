## A TrueType glyph can borrow missing bytes from the next glyph
- where: packages/font/src/outline/variation/tupleVariations.ts:176 (gvarReader)
- scenario: A local variable font has a truncated glyph variation record followed by an intact record for the next glyph. The first glyph's tuple reads can run through the next record because they use a view of the entire gvar table. It can acquire bogus outlines and advances where the damaged glyph should keep its default values.
- evidence: read
- severity: medium
- size: function
- cause: glyph variation reads ignore the next loca-style offset
- confidence: sure

## A short tuple payload can consume the next tuple's deltas
- where: packages/font/src/outline/variation/tupleVariations.ts:94 (sumTuples)
- scenario: A glyph or CVT variation record has two tuples and the first tuple's packed deltas end before all the point deltas it declares. Reading the first tuple consumes bytes belonging to the second, then resets the cursor and reads those same bytes again. The affected glyph or control values should fall back to their defaults.
- evidence: read
- severity: low
- size: function
- cause: tuple size advances the cursor without bounding reads
- confidence: sure

## A truncated glyf record can be accepted as a complete glyph
- where: packages/font/src/outline/variation/glyf.ts:75 (readGlyphs)
- scenario: The last loca offset of a damaged or partially exported font exceeds the glyf table, but the available portion of its last record contains a complete decodable glyph. The instance returns that glyph and its bounds because the reader clips the end. The reader's stated contract rejects records running past the table, and static export should emit an empty glyph for this record.
- evidence: read
- severity: low
- size: line
- cause: clipped record end masks an out-of-range loca offset
- confidence: sure

## Outline lookup runs required substitutions from unrelated scripts
- where: packages/font/src/outline/variation/requiredSubstitution.ts:62 (readRequired)
- scenario: A multilingual variable font has separate Latin and Cyrillic rvrn feature records with different substitutions for a shared punctuation glyph. Outline lookup unions both records' lookups and can return the Cyrillic alternate for Latin text. Shaping uses the record referenced by the run's language system.
- evidence: read
- severity: medium
- size: design
- cause: feature selection ignores ScriptList and LangSys
- confidence: sure

## Static export can change a shared PairSet's record layout under a second subtable
- where: packages/font/src/outline/variation/staticLayout.ts:173 (pairRanges)
- scenario: Two PairPos format 1 subtables with the same value formats share a PairSet containing a device-only VariationIndex column. Settlement converts the shared records into scalar fields under the first subtable. The second skips the shared PairSet and retains the old device-offset format for those bytes, so its kerning is lost or read as a device adjustment. Both references need to agree on the settled records' format.
- evidence: read
- severity: medium
- size: design
- cause: deduplication remembers the PairSet but discards its format conversion
- confidence: sure

## Registration options allow a combination the API rejects synchronously
- where: packages/font/src/outline/outlineRegistry.ts:110 (parserFor)
- scenario: A caller layers a custom parser over shared registration options that already carry an opentype.js parsed font. The resulting options typecheck and registration throws. The two documented alternatives can be declared as mutually exclusive so this combination fails at the call site.
- evidence: read
- severity: low
- size: design
- cause: independent optional fields represent mutually exclusive alternatives
- confidence: sure

## An accented composite can lose its component's varied advance
- where: packages/font/src/outline/variation/glyfInstance.ts:51 (phantomsOf)
- scenario: A no-HVAR TrueType font uses USE_MY_METRICS on the base A of Á. The base gets a wider advance at Bold and the composite has its own gvar tuple moving the accent, with zero phantom deltas. The composite's zero phantom array is returned before checking the metrics component, so Á stays at its default advance instead of tracking A.
- evidence: read
- severity: medium
- size: function
- cause: composite phantom deltas take precedence over the designated metrics component
- confidence: likely

## A broken HVAR advance map suppresses otherwise usable gvar advances
- where: packages/font/src/outline/variation/advances.ts:37 (variationMetrics)
- scenario: A variable font has a readable HVAR item store and a truncated advance-map offset, with valid gvar phantom deltas. HVAR still supplies an advance function, which catches the map read and returns zero. The selection in instanceAdvances therefore never uses gvar, so glyph widths stay at default while the outlines vary.
- evidence: read
- severity: medium
- size: function
- cause: an unreadable mapping is collapsed into a valid zero delta
- confidence: sure

## A static Bold instance can still identify itself as Regular
- where: packages/font/src/outline/variation/staticFont.ts:173 (setFields)
- scenario: A variable font has Regular as its default and a named Bold instance at wght 700. Static export writes weight class 700 but inherits the default's head.macStyle Bold bit and OS/2.fsSelection Bold and Regular bits. Consumers reading style flags see Regular while consumers reading the weight class see Bold.
- evidence: read
- severity: medium
- size: function
- cause: instance weight changes without settling related style flags
- confidence: sure

## Static export leaves variable color paints at their default coordinates
- where: packages/font/src/outline/variation/staticFont.ts:48 (staticFont)
- scenario: A glyf-based variable color font varies a COLR v1 gradient or paint transform along the selected axis. The cut font keeps the variable COLR paint and its store but removes fvar and avar, so a renderer loading the exported font no longer has the selected coordinates for that paint. The exported color glyph can disagree with the selected instance even when its glyf outline is correct.
- evidence: read
- severity: low
- size: design
- cause: a retained table still depends on axes removed by export
- confidence: sure

## An rvrn lookup can substitute a glyph its lookup flags exclude
- where: packages/font/src/outline/variation/requiredSubstitution.ts:88 (singleSubtables)
- scenario: An rvrn SingleSubst subtable covers a combining mark that GDEF classifies as a mark, and the lookup has IgnoreMarks set. A shaper skips that mark. The outline lookup collects the subtable without its flags and applies its replacement to the standalone mark code point.
- evidence: read
- severity: low
- size: function
- cause: single-substitution lookup flags are discarded
- confidence: sure

## A short cvar table with another version can still change hint control values
- where: packages/font/src/outline/variation/tupleVariations.ts:187 (cvarDeltas)
- scenario: A variable font has an unrecognized or damaged cvar version but its remaining bytes look like version 1 tuple data. Export interprets those bytes as deltas and changes the static CVT. The unreadable table should leave the original control values in place.
- evidence: read
- severity: low
- size: line
- cause: cvar version is never checked
- confidence: sure

## CFF2 blending can read beyond the declared variation store
- where: packages/font/src/outline/variation/cff2Outline.ts:54 (cff2Outlines)
- scenario: A font export has a CFF2 VariationStore truncated before the end of its ItemVariationData, followed by other CFF2 sections. The outline reader skips the length field and supplies the entire CFF2 table to the store reader. If the remaining reads land in those following sections, blends can use unrelated bytes and return the wrong outline instead of rejecting the truncated store.
- evidence: read
- severity: low
- fix: packages/font/src/outline/variation/itemVariationStore.ts
- size: function
- cause: the declared VariationStore extent is ignored
- confidence: sure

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

<!-- done: 13 findings, files read: 24 -->
