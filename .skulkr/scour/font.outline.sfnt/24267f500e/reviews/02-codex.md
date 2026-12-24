## Extracted TTC members lack a standalone checksum adjustment
- where: packages/font/src/outline/sfnt.ts:244 (extractFont)
- scenario: Extract a regular macOS TrueType collection member and save its standalone bytes → the head checksum adjustment is copied from the collection even though the directory and table offsets have changed, so a standalone checksum validator can reject the result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collection head copied verbatim
- confidence: sure

## Scaled composite offsets are applied as unscaled translations
- where: packages/font/src/outline/variation/glyphOutline.ts:45 (placed)
- scenario: Open a variable TrueType glyph whose component has SCALED_COMPONENT_OFFSET, a uniform 0.5 scale, and an x offset of 100 → the outline places the part 100 units over instead of 50, and the static writer uses the misplaced outline for bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: component offset flags ignored
- confidence: sure

## Composite instruction flags on earlier components are lost
- where: packages/font/src/outline/variation/glyf.ts:156 (parseComposite)
- scenario: Freeze a hinted composite whose first component sets WE_HAVE_INSTRUCTIONS and whose final component omits it → the trailing program is skipped on read and omitted on write, even though any component can signal its presence.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only final component flags checked
- confidence: sure

## Zero-contour glyphs lose their hinting program
- where: packages/font/src/outline/variation/glyf.ts:89 (parseGlyph)
- scenario: Freeze a TrueType font containing a zero-contour spacing glyph with a program that adjusts its phantom points → the glyph becomes a zero-byte record and its grid-fitted metrics can change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero contours conflated with absent glyph data
- confidence: sure

## avar version 2 cross-axis adjustments are silently dropped
- where: packages/font/src/outline/variation/coordinates.ts:25 (readSegmentMaps)
- scenario: Instantiate a variable font with avar version 2 whose width mapping depends on weight → the reader accepts the table and applies its segment maps alone, producing different normalized coordinates and outlines from a renderer that applies the cross-axis deltas.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: version 2 extension ignored
- confidence: sure

## Freezing a vertical variable font drops its VVAR metrics
- where: packages/font/src/outline/variation/staticFont.ts:74 (staticFont)
- scenario: Embed a vertical Japanese variable font whose VVAR changes a glyph's advance height or top side bearing at the selected weight → the cut computes values from gvar phantoms alone and removes VVAR, so vertical placement differs from the selected instance.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/variation/advances.ts
- size: function
- cause: VVAR never read before removal
- confidence: sure

## Freezing a font leaves HVAR side-bearing changes behind
- where: packages/font/src/outline/variation/staticFont.ts:69 (staticFont)
- scenario: Embed a TrueType variable instance with an explicit HVAR left-side-bearing mapping → the advance takes its HVAR delta but the bearing takes only the outline and phantom changes, so the static horizontal metrics can disagree with the selected instance.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/variation/advances.ts
- size: function
- cause: HVAR handling reads only the advance map
- confidence: sure

## MVAR edits unsigned Windows ascent and descent as signed values
- where: packages/font/src/outline/variation/staticFont.ts:160 (setFields)
- scenario: Freeze a high-units-per-em font with a Windows ascent of 32760 and an hcla delta of 20 → the static OS/2 ascent is clipped to 32767 rather than written as the valid unsigned value 32780.
- evidence: read
- severity: low
- fix:
- size: line
- cause: signed saturating writer shared by unsigned fields
- confidence: sure

## Device-only GPOS fields lose their hinting adjustments
- where: packages/font/src/outline/variation/staticLayout.ts:69 (settledFormat)
- scenario: Cut a font with a GDEF variation store and a GPOS positioning record whose xAdvance device field names an ordinary ppem Device table without an xAdvance base field → the static record gains a zero base field and loses the ppem adjustment.
- evidence: read
- severity: low
- fix:
- size: design
- cause: device-only fields converted before classifying their targets
- confidence: sure

## Applying feature substitutions drops parameters from all features
- where: packages/font/src/outline/variation/featureVariations.ts:80 (withFeatureList)
- scenario: Freeze a font whose selected region swaps a feature while a separate stylistic set has a UI name in FeatureParams → the static stylistic set still applies but loses its menu name because the rebuilt feature list has zero parameter offsets for every feature.
- evidence: read
- severity: low
- fix:
- size: function
- cause: feature reconstruction preserves lookup indexes alone
- confidence: sure

## A matching feature swap can silently disappear when a header offset is already large
- where: packages/font/src/outline/variation/featureVariations.ts:25 (withFeaturesAt)
- scenario: Cut an instance from a large GSUB with its lookup list near the 16-bit offset limit and a matching substitution → prefixing the rebuilt feature list would exceed the limit, so the code returns the base features after already clearing the variation offset.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: feature variations cleared before a viable replacement is written
- confidence: sure

## WOFF unpacking can produce a stale standalone checksum
- where: packages/font/src/outline/woff.ts:74 (sfntFromWoff)
- scenario: Unpack a WOFF whose stored table order differs from directory order, for example after conversion from an sfnt laid out in parser access order → the rebuilt sfnt puts tables in directory order and changes their offsets without adjusting the head checksum, so standalone checksum validation can fail.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: original checksum adjustment carried into new layout
- confidence: sure

## Repeated waits on a ready outline accumulate promise reactions
- where: packages/font/src/outline/outlineRegistry.ts:289 (loadFontOutlines)
- scenario: Repeatedly convert text to outlines with the same registered family → every load call adds a reaction to the pending retirement promise, even when the load has long since settled. Those reactions accumulate until unregister or replacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Promise.race attaches to a face-lifetime pending promise on every wait
- confidence: sure

## A source thunk can start a second load before the first load is published
- where: packages/font/src/outline/outlineRegistry.ts:299 (beginLoad)
- scenario: A registered source thunk initiates a load of its own face through loadFontOutlines while preparing the bytes → both the slot load and source-read promise are still unset because the thunk runs synchronously before either assignment, causing repeated thunk entry and potentially a stack overflow.
- evidence: read
- severity: low
- fix:
- size: function
- cause: user callback runs before the in-flight promise is installed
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

<!-- done: 14 findings, files read: 20 -->
