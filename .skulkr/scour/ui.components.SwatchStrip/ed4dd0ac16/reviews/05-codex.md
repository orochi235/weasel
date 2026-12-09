## The default story incorrectly says a reload starts with empty recents
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.stories.tsx:46 (Default)
- scenario: Reload the default story after applying a color. The new in-memory store is immediately seeded with three colors by StripWithField, so the recent row shows the seed colors instead of the documented empty state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story description omits store seeding
- confidence: sure

## The color label can announce a partially transparent swatch as opaque
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:59 (describeColor)
- scenario: Record #ff0000fe as a recent color. Its 254/255 alpha rounds to 100 percent and drops the opacity label, giving it the same accessible name as #ff0000ff even though the store retains both swatches separately. The label should preserve the opacity distinction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: opacity check uses rounded alpha
- confidence: sure

## A rounded color match can mark the wrong swatch ahead of an exact match
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:66 (colorKey)
- scenario: Offer #ff0000 followed by rgb(255 0 0 / 99.9%) and apply the second swatch in a controlled strip. rgbaToHex rounds both alpha values to ff, so currentIn marks the opaque first swatch even though the second swatch exactly matches the supplied value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: channel rounding before color comparison
- confidence: sure

## CSS keyword aliases can leave the current swatch unmarked
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:66 (colorKey)
- scenario: Offer a swatch with value "currentColor" and pass value="currentcolor" to the strip. Both are spellings of the same case-insensitive CSS keyword. The paint parser does not recognize this keyword, and the fallback preserves case, leaving the swatch unmarked.
- evidence: read
- severity: low
- fix:
- size: function
- cause: case-sensitive fallback for CSS keywords
- confidence: sure

## Changing palettes on an arc replaces the focused palette picker
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:137 (SwatchStrip)
- scenario: In a curved Along with two palettes, use the keyboard to open the picker and select the other palette. The palette ID changes the key of the entire ring group, including the Select trigger. The old trigger disappears, so focus cannot return to it when the picker closes. The palette picker should retain keyboard focus across a selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: changing palette key encloses the picker
- confidence: sure

## Adding a recents store remounts the existing palette controls
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:188 (SwatchStrip)
- scenario: Focus a palette swatch in a strip without a recent colors store, then set its store prop, for example when enabling the recent colors feature. Inserting a provider above the grid replaces the existing palette subtree, removing browser focus. The existing palette control should survive enabling the recent row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: conditional provider changes the palette's ancestry
- confidence: sure

## The ring readout reports zero radius for a populated arc with an empty recents ring
- where: packages/ui/src/components/SwatchStrip/lab/useRingReading.ts:39 (readRings)
- scenario: Set the arc story's Recent colors knob to zero at the default 520 px box and 16 px inset. The outer ring still contains the Recent heading and empty message at radius 244 px, but with no swatch measurements its readout reports radius 0. The readout should use an available ring measurement or show that the radius is unavailable.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx
- size: function
- cause: empty measurements averaged as zero
- confidence: sure

## Ring readouts print the full range as a plus-or-minus deviation
- where: packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx:15 (ringRows)
- scenario: If two measured radii are 100 and 102 px, the row prints 101 ±2 px because radiusSpread is max minus min. The actual measurements are 1 px from the mean. Spacing uses the same misleading notation for its full range.
- evidence: read
- severity: low
- fix:
- size: line
- cause: range displayed as a deviation around the mean
- confidence: sure

## The arc story promises arrow navigation across a boundary that requires Tab
- where: packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx:59 (SwatchArcView)
- scenario: In the default top-arc story, focus a center swatch on the Recent colors ring and press Down. The next ring inward belongs to Basic, but the Recent group's keyboard handler considers only swatches in that group. The note promises movement across to the next ring without explaining that the reader must tab between groups.
- evidence: read
- severity: low
- fix:
- size: line
- cause: navigation description omits group boundaries
- confidence: sure

## Files read

packages/ui/src/components/SwatchStrip/SwatchStrip.module.css
packages/ui/src/components/SwatchStrip/SwatchStrip.stories.tsx
packages/ui/src/components/SwatchStrip/SwatchStrip.tsx
packages/ui/src/components/SwatchStrip/index.ts
packages/ui/src/components/SwatchStrip/lab/SwatchArc.stories.module.css
packages/ui/src/components/SwatchStrip/lab/SwatchArc.stories.tsx
packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx
packages/ui/src/components/SwatchStrip/lab/swatchArcConfig.ts
packages/ui/src/components/SwatchStrip/lab/useRingReading.ts
packages/ui/src/components/SwatchStrip/palettes.ts

<!-- done: 9 findings, files read: 10 -->
