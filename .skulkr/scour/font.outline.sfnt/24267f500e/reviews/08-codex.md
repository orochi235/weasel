## Outline rendering applies variation substitutions from inactive scripts and languages
- where: packages/font/src/outline/variation/requiredSubstitution.ts:67 (readRequired)
- scenario: Open a font with separate Latin and Cyrillic rvrn features, where both cover a glyph shared by the scripts, such as a digit. The outline reader gathers both features and runs their lookups in sequence. A shaper selects only the feature indexes for the run's script and language. The outline can therefore show the wrong alternate and use its advance.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/opentypeParser.ts
- size: design
- cause: feature tags are collected without resolving ScriptList and LangSys membership
- confidence: sure

## A shared PairSet can be read as offsets after its records have been converted to values
- where: packages/font/src/outline/variation/staticLayout.ts:173 (pairRanges)
- scenario: Two PairPos format 1 subtables with the same device-only xAdvance format share a PairSet whose records reference VariationIndex tables. During static export the first subtable converts the records to signed xAdvance values and updates its format. The second skips the already-visited set, keeps the device-offset format, and still points at the same bytes. Its xAdvance adjustment is lost and its consumer can interpret those signed values as device offsets.
- evidence: read
- severity: low
- size: function
- cause: shared record visitation does not propagate a changed value format to every owner
- confidence: sure

## The outline registration type admits the two parser options that registration rejects
- where: packages/font/src/outline/outlineRegistry.ts:47 (RegisterFontOutlinesOptions)
- scenario: A caller assembles options with an already parsed font and a custom parser, for example by spreading the parser override onto options built earlier. The object typechecks against the public options type and registerFontOutlines throws synchronously. The documented mutually exclusive options should be represented by the type.
- evidence: read
- severity: low
- size: design
- cause: independent optional fields represent mutually exclusive options
- confidence: sure

## A composite's variation data can mask its metrics component
- where: packages/font/src/outline/variation/glyfInstance.ts:51 (phantomsOf)
- scenario: A variable TrueType font without HVAR has an accented composite that takes its metrics from the base letter with USE_MY_METRICS. The base letter's advance changes with weight and the composite's own gvar record only repositions the accent. Because the composite has a tuple record, its zero phantom deltas win and its advance stays at the default while the base letter's advance varies. The component selected for metrics should supply the phantom points even when the composite positions its components with gvar.
- evidence: read
- severity: medium
- size: function
- cause: metrics inheritance is used only as a fallback for absent glyph deltas
- confidence: likely

## Exported bold instances still carry the regular face's style flags
- where: packages/font/src/outline/variation/staticFont.ts:173 (setFields)
- scenario: Export the named Bold instance at weight 700 from a variable font whose default is Regular at 400. The emitted OS/2 usWeightClass is 700, but OS/2 fsSelection can still declare Regular and omit Bold, and head.macStyle can still omit Bold. Consumers reading the binary's style flags classify the exported instance inconsistently with its weight.
- evidence: read
- severity: medium
- size: function
- cause: weight class is updated without synchronizing style flags
- confidence: sure

## Static GPOS export drops ppem adjustments from mixed device-only columns
- where: packages/font/src/outline/variation/staticLayout.ts:69 (settledFormat)
- scenario: A variable font has a device-only xPlacement column where one glyph uses a VariationIndex and another uses a pixel-size Device table. Exporting one instance converts the whole column into design-unit xPlacement. The glyph that had the Device table now receives zero at every size, including sizes where the original table supplied a correction. The static font should retain both adjustments.
- evidence: read
- severity: low
- size: design
- cause: the in-place rewrite reuses an offset column for design-unit values
- confidence: sure

## avar version 2 evaluates cross-axis regions at unquantized coordinates
- where: packages/font/src/outline/variation/coordinates.ts:81 (readAvar)
- scenario: A named instance maps between adjacent F2DOT14 values after the axis segment map. If the lower value is a cross-axis region peak, a mapped value just above it can receive a partial delta even when it rounds to the peak and should receive the full delta. The result feeds outlines, advances and feature selection using the wrong coordinates.
- evidence: read
- severity: low
- size: line
- cause: segment-map coordinates stay fractional through variation store evaluation
- confidence: likely

## A glyph whose loca end is outside glyf can be accepted as complete
- where: packages/font/src/outline/variation/glyf.ts:75 (readGlyphs)
- scenario: A font's last glyph starts inside glyf and has a complete-looking outline, but its final loca offset is past the declared end of glyf. The variable outline reader clamps that offset and can return the glyph and its bounds, even though its record extends past the table. The reader's stated behavior is to return null for an unreadable record.
- evidence: read
- severity: low
- size: line
- cause: the record end is clipped instead of validated
- confidence: sure

## Shared CFF2 local subroutines can make a valid font fail to load
- where: packages/font/src/outline/variation/cff2Outline.ts:78 (fontDict)
- scenario: A CFF2 font has multiple Font DICTs sharing a Private DICT and its local-subroutine INDEX. The structural checker counts that INDEX once, but the outline reader builds and charges a new copy per Font DICT. With enough sharing, the aggregate charge exhausts the table-byte budget even though each distinct INDEX fits. All glyphs lose their outline face.
- evidence: read
- severity: low
- size: function
- cause: the outline loader does not reuse shared local-subroutine INDEXes
- confidence: sure

## A truncated glyph variation record can borrow deltas from the next glyph
- where: packages/font/src/outline/variation/tupleVariations.ts:181 (gvarReader)
- scenario: Load a variable TrueType font with a shortened gvar block for one glyph followed by an intact block for the next glyph. If the first glyph's applying tuple lacks enough packed delta bytes, the cursor can keep reading into the following glyph or beyond the tuple's declared size. The first glyph can then move points or metrics using unrelated bytes instead of falling back to its stored shape and metrics.
- evidence: read
- severity: low
- size: function
- cause: packed reads are bounded by the enclosing table instead of the glyph block and tuple payload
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

<!-- done: 10 findings, files read: 24 -->
