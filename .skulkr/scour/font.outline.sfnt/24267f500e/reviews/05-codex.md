## Required variation substitution combines features from unrelated scripts
- where: packages/font/src/outline/variation/requiredSubstitution.ts:53 (readRequired)
- scenario: A multilingual font has two rvrn FeatureRecords for different LangSys records, with different substitutions for a shared glyph. The outline face applies the union of their lookups, so an English run can draw the alternate from another script while the browser applies the English run's feature alone.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/opentypeParser.ts
- size: design
- cause: FeatureList scanned without ScriptList or LangSys selection
- confidence: sure

## Mutually exclusive registration options typecheck together and throw
- where: packages/font/src/outline/outlineRegistry.ts:47 (RegisterFontOutlinesOptions)
- scenario: A caller spreads options holding a pre-parsed font and adds its custom parser. The resulting object typechecks for registerFontOutlines, then parserFor throws synchronously. The declared options should reject the combination that the documented API forbids.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: independently optional fields for mutually exclusive modes
- confidence: sure

## Static GPOS can decode a shared pair set with two incompatible value formats
- where: packages/font/src/outline/variation/staticLayout.ts:173 (pairRanges)
- scenario: Two PairPos format 1 subtables share a PairSet with a device-only XAdvance VariationIndex column. The first subtable turns that column into a signed advance and changes its header. The second skips the shared set and retains its original header, so a run matching it interprets the baked advance as a device offset and loses the kerning delta.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: shared pair-set edits deduplicated independently of referring format headers
- confidence: sure

## A feature parameter can leave instance substitutions in the variation table
- where: packages/font/src/outline/variation/featureVariations.ts:53 (withFeatureList)
- scenario: A weight instance substitutes rvrn and the same GSUB table has a named stylistic set with FeatureParams. The export leaves the base feature unchanged and writes an unconditional FeatureVariations record. A consumer that reads static FeatureList entries without evaluating FeatureVariations therefore sees the default glyph instead of the instance glyph.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: feature parameters prevent promoting the selected alternate into the base list
- confidence: sure

## A static bold instance retains the default face's style flags
- where: packages/font/src/outline/variation/staticFont.ts:172 (setFields)
- scenario: Cut a named Bold instance at wght 700 from a variable font whose default is Regular 400. The export sets OS/2.usWeightClass to 700 but leaves the regular and bold bits of OS/2.fsSelection and the bold bit of head.macStyle at the default. Style metadata readers can classify the embedded Bold instance as Regular.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: weight class changed without synchronizing style flags
- confidence: sure

## Static export leaves variable color paint at the default instance
- where: packages/font/src/outline/variation/staticFont.ts:48 (staticFont)
- scenario: Export a non-default instance of a TrueType COLR v1 font whose axis moves a color paint transform or gradient stop. The monochrome outlines are varied and fvar is removed, but COLR retains its original variable paint data. A color-capable reader has no axis position at which to apply those paint deltas, so the color result can differ from the named instance.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: variable COLR paint is copied through the static cut
- confidence: sure

## Static export drops MVAR changes to grid-fitting thresholds
- where: packages/font/src/outline/variation/metricDeltas.ts:16 (FIELDS)
- scenario: Cut a TrueType named instance with a gsp0 MVAR delta that moves the first gasp range boundary from 12 to 16 ppem. The cut keeps the original gasp table and removes MVAR. At 14 ppem its rasterizer selects the wrong range.
- evidence: read
- severity: low
- fix: packages/font/src/outline/variation/staticFont.ts
- size: design
- cause: gasp range thresholds are absent from the metric field map
- confidence: sure

## A truncated glyph variation record can borrow deltas from the next glyph
- where: packages/font/src/outline/variation/tupleVariations.ts:170 (gvarReader)
- scenario: In a downloaded variable font, one glyph's gvar record ends within its packed deltas but the following glyph's record is intact. The reader checks that the offsets increase, then decodes against the whole gvar table. An active tuple can use the neighboring record's bytes as point or advance deltas instead of falling back to the damaged glyph's stored values.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: glyph end offset is ignored while reading tuple data
- confidence: sure

## A composite's placement-only variation can suppress inherited advance variation
- where: packages/font/src/outline/variation/glyfInstance.ts:51 (phantomsOf)
- scenario: In a TrueType variable font without HVAR, an accented glyph uses USE_MY_METRICS on its base component and has a gvar tuple to reposition the accent without touching the phantom points. The base glyph gains advance at the new weight. Because the composite has its own tuple, phantomsOf returns its zero-filled phantoms before checking the base and the accented glyph keeps the default advance.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: presence of any composite tuple bypasses the metric component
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

<!-- done: 9 findings, files read: 24 -->
