## Required substitutions run outside their declared script and language
- where: packages/font/src/outline/variation/requiredSubstitution.ts:57 (readRequired)
- scenario: A variable font exposes separate rvrn features for latn and cyrl, with both lookups covering a glyph shared by those scripts. Drawing Latin text applies the Cyrillic lookup too, since every rvrn in FeatureList is recruited without consulting ScriptList. The outline can differ from the browser-shaped glyph at the zoom threshold.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/opentypeParser.ts
- size: design
- cause: feature collection ignores script and language membership
- confidence: sure

## A shared PairSet leaves one GPOS subtable with the old value format
- where: packages/font/src/outline/variation/staticLayout.ts:173 (pairRanges)
- scenario: Two PairPos format 1 subtables with the same value formats point to a shared PairSet whose first ValueRecord has only an XAdvance VariationIndex. Static export converts that slot to an XAdvance value and changes the first subtable's format. The second skips the set entirely when deciding its format and still interprets the resulting signed advance as a device-table offset.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the deduplication guard also skips format discovery
- confidence: sure

## Scaled offsets rotate with a composite component
- where: packages/font/src/outline/variation/glyphOutline.ts:50 (placed)
- scenario: A variable TrueType glyph contains a rotated component with SCALED_COMPONENT_OFFSET and offset (100, 0). A pure quarter-turn has unit scale on both axes, so the scaled translation is still (100, 0). Applying the entire matrix to the offset puts the rotated component at (0, 100) instead, shifting the outline and the bounds emitted for the instance.
- evidence: read
- severity: low
- fix:
- size: line
- cause: full transform used in place of axis scale magnitudes
- confidence: sure

## CFF2 outlines ignore the font's coordinate transform
- where: packages/font/src/outline/variation/cff2Outline.ts:62 (cff2Outlines)
- scenario: A CFF2 face uses a nondefault Top DICT FontMatrix to map charstring coordinates to em space. For example, raw coordinates on a 1000-unit grid can be expressed with a 0.001 matrix even when head declares a different unitsPerEm. The reader only scales raw coordinates by 1/unitsPerEm, so the outline has the wrong size relative to hmtx and the browser-rendered face.
- evidence: read
- severity: low
- fix: packages/font/src/outline/cffCheck.ts
- size: design
- cause: FontMatrix ignored
- confidence: likely

## Exported bold instances retain the regular face style flags
- where: packages/font/src/outline/variation/staticFont.ts:173 (setFields)
- scenario: Export the Bold instance of a variable TrueType family whose default face is Regular. The static file has usWeightClass 700 but retains the default head.macStyle bold bit and OS/2.fsSelection BOLD and REGULAR bits. Consumers reading the style flags classify the exported font as regular, while consumers reading the weight class classify it as bold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: weight metadata update omits style flags
- confidence: sure

## An inactive composite tuple suppresses inherited metric deltas
- where: packages/font/src/outline/variation/glyfInstance.ts:51 (phantomsOf)
- scenario: In a TrueType variable font without HVAR, an accented composite takes its metrics from its base letter with USE_MY_METRICS. Its own gvar entry only moves the accent along slnt. At an upright bold instance that tuple contributes zero, but its zero-filled array wins over the base letter's active weight delta, so the accented glyph retains its regular advance while the base letter widens.
- evidence: read
- severity: low
- fix: packages/font/src/outline/variation/tupleVariations.ts
- size: function
- cause: presence of tuple data takes precedence over the metric component
- confidence: sure

## A truncated gvar tuple can take missing deltas from its neighbor
- where: packages/font/src/outline/variation/tupleVariations.ts:94 (sumTuples)
- scenario: A damaged font has a glyph with two tuples, and the first tuple ends before its y delta run. The reader consumes bytes across the first tuple's recorded end, then resets its cursor to that end and reads the second tuple again. The first tuple can move the glyph using unrelated values even though damaged variation data should leave the glyph at its stored outline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tuple decoding only checks the enclosing table boundary
- confidence: sure

## A registration accepts parser options that it immediately rejects
- where: packages/font/src/outline/outlineRegistry.ts:49 (RegisterFontOutlinesOptions)
- scenario: A caller supplies a parsed font and a custom parser while composing registration options. Both properties typecheck together even though parserFor always throws before registering the face. The mutually exclusive option forms can be enforced by the signature.
- evidence: read
- severity: low
- fix:
- size: design
- cause: mutually exclusive fields are independent optional properties
- confidence: sure

## Static color-font exports retain variation indices in their paint tables
- where: packages/font/src/outline/variation/staticFont.ts:49 (staticFont)
- scenario: Export a named TrueType COLRv1 instance whose axis varies a PaintVarTranslate offset, such as the displacement of a colored shadow. The export removes fvar and freezes the glyphs, but copies COLR's variable paints and variation store verbatim. A COLRv1 renderer can no longer resolve the selected displacement and paints the default shadow or rejects the variable paint.
- evidence: read
- severity: low
- fix:
- size: design
- cause: static conversion omits COLRv1 variation data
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

<!-- done: 9 findings, files read: 24 -->
