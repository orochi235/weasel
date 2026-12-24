## Extracted TTC members retain an invalid standalone checksum adjustment
- where: packages/font/src/outline/sfnt.ts:246 (extractFont)
- scenario: Select a regular face from a TTC for embedding. Its table offsets and directory change, but the copied head.checkSumAdjustment still belongs to the collection. A standalone checksum validator rejects the extracted font.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/writeSfnt.ts
- size: function
- cause: stale container checksum adjustment
- confidence: sure

## Scaled composite offsets are treated as unscaled
- where: packages/font/src/outline/variation/glyphOutline.ts:43 (placed)
- scenario: A variable TrueType component explicitly marks its XY offset as scaled and has a half-scale matrix and an x offset of 100. The live outline moves it by 100 units instead of 50. The static export retains the component flag but calculates its bounds from the misplaced outline.
- evidence: read
- severity: medium
- size: function
- cause: ignored component offset flags
- confidence: sure

## Static export discards VVAR advance and bearing changes
- where: packages/font/src/outline/variation/staticFont.ts:73 (staticFont)
- scenario: Export an instance of a vertically set TrueType font whose VVAR changes a glyph's advance height while its gvar phantom points stay fixed. The exported glyph keeps the old height and the VVAR table that carried the change is gone, so vertical text spaces differently.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/variation/advances.ts
- size: function
- cause: vertical metrics use only phantom deltas
- confidence: sure

## Static export ignores explicit HVAR left-side-bearing adjustments
- where: packages/font/src/outline/variation/staticFont.ts:70 (staticFont)
- scenario: Export a TrueType instance whose HVAR left-side-bearing map supplies a nonzero adjustment separate from the gvar phantom-derived bearing. The exported advance uses HVAR but the bearing keeps the phantom-derived value after HVAR is removed.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/variation/advances.ts
- size: function
- cause: HVAR reader exposes only advance deltas
- confidence: sure

## Static export drops PPEM adjustments from device-only positioning values
- where: packages/font/src/outline/variation/staticLayout.ts:75 (settleValue)
- scenario: A variable font has a GDEF variation store and a GPOS device-only x-placement value backed by an ordinary Device table. Export changes that field into a plain x-placement value of zero, so the adjustment disappears at the pixel sizes the Device table covers.
- evidence: read
- severity: low
- size: design
- cause: format conversion assumes device-only fields are variation indexes
- confidence: sure

## Static export drops instructions on zero-contour glyphs
- where: packages/font/src/outline/variation/glyf.ts:89 (parseGlyph)
- scenario: A variable TrueType space has a nonempty zero-contour glyph record with instructions that adjust its phantom points during hinting. Export replaces that record with an empty loca interval and the hinted advance can change.
- evidence: read
- severity: low
- size: function
- cause: contour count conflated with an empty glyph record
- confidence: sure

## Layout export silently loses selected features when the replacement list exceeds offset reach
- where: packages/font/src/outline/variation/featureVariations.ts:21 (withFeaturesAt)
- scenario: A large GSUB table has its LookupList near the end of the 16-bit header offset range. An instance selects an alternate feature, but inserting the rebuilt feature list would push that offset over 65535. The function returns the old list after clearing FeatureVariations, so substitution uses the default lookups permanently.
- evidence: read
- severity: medium
- size: design
- cause: variation offset cleared before a fallible rewrite
- confidence: sure

## Rebuilding one alternate layout feature drops the parameters of every feature
- where: packages/font/src/outline/variation/featureVariations.ts:67 (withFeatureList)
- scenario: A named instance changes one GSUB feature in a font that also exposes stylistic sets or character variants with UI labels. Export duplicates the entire feature list with zero FeatureParams offsets, so labels and character-variant metadata disappear even from untouched features.
- evidence: read
- severity: low
- size: function
- cause: feature reconstruction copies only lookup indices
- confidence: sure

## Version 2 avar cross-axis adjustments are ignored
- where: packages/font/src/outline/variation/coordinates.ts:73 (normalizedCoordinates)
- scenario: A version 2 avar font uses a variation store to change the normalized width coordinate at a nondefault weight. The code applies only independent segment maps, so glyph deltas, advance deltas and feature conditions are evaluated at the wrong width.
- evidence: read
- severity: low
- size: design
- cause: normalization implements only avar segment maps
- confidence: sure

## Exported italic named instances keep the default face's style flags
- where: packages/font/src/outline/variation/staticFont.ts:157 (setFields)
- scenario: Export a named italic instance on an ital axis from a font whose default is upright. The output outlines are italic but OS/2.fsSelection and head.macStyle continue to describe the upright default, so consumers that select faces from those flags classify the exported face incorrectly.
- evidence: read
- severity: medium
- size: function
- cause: style metadata omits the ital axis
- confidence: sure

## Static MVAR writes treat unsigned Windows metrics as signed
- where: packages/font/src/outline/variation/staticFont.ts:160 (setFields)
- scenario: An instance's hcla or hcld adjustment drives a small unsigned Windows ascent or descent below zero. The static writer stores the negative value as a signed word, which a consumer reads as an unsigned value near 65535 instead of zero.
- evidence: read
- severity: low
- size: line
- cause: signed writer shared by unsigned metric fields
- confidence: sure

## Repacking WOFF tables in tag order can invalidate the sfnt checksum
- where: packages/font/src/outline/woff.ts:61 (sfntFromWoff)
- scenario: Unpack a WOFF whose physical table order differs from its tag-sorted directory and whose head adjustment matches the original physical order. Repacking by directory index changes the offsets without updating the adjustment, so a checksum-verifying consumer can reject the result.
- evidence: read
- severity: low
- fix: packages/font/src/outline/writeSfnt.ts
- size: function
- cause: copied checksum adjustment after table relocation
- confidence: sure

## Retired loads still invalidate layouts and publish registry updates
- where: packages/font/src/outline/outlineRegistry.ts:311 (runLoad)
- scenario: Start a load for a URL face, unregister it, then let the fetch and parser finish. The removed face cannot be queried, but its completion still bumps registry subscribers and the global generation used to invalidate text layout. A late failure also warns about a face the caller already removed.
- evidence: read
- severity: low
- size: function
- cause: settlement publishes without checking slot ownership
- confidence: sure

## Files read

packages/font/src/outline/outlineRegistry.ts
packages/font/src/outline/readOutlineSource.ts
packages/font/src/outline/sfnt.ts
packages/font/src/outline/tag.ts
packages/font/src/outline/variation/advances.ts
packages/font/src/outline/variation/coordinates.ts
packages/font/src/outline/variation/featureVariations.ts
packages/font/src/outline/variation/fontInstance.ts
packages/font/src/outline/variation/glyf.ts
packages/font/src/outline/variation/glyfInstance.ts
packages/font/src/outline/variation/glyphOutline.ts
packages/font/src/outline/variation/inRange.ts
packages/font/src/outline/variation/itemVariationStore.ts
packages/font/src/outline/variation/metricDeltas.ts
packages/font/src/outline/variation/staticFont.ts
packages/font/src/outline/variation/staticLayout.ts
packages/font/src/outline/variation/tupleVariations.ts
packages/font/src/outline/woff.ts
packages/font/src/outline/writeSfnt.ts
packages/font/src/outline/writtenFont.fixture.ts

<!-- done: 13 findings, files read: 20 -->
