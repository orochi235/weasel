## Nearly opaque swatches lose opacity in their accessible names

- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:60 (describeColor)
- scenario: Record `#334455fe` in Recent Colors. Its swatch is named `#334455`, exactly like the `#334455ff` swatch. A screen reader needs an opacity distinction between the two.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounded percentage used to test full opacity
- confidence: sure

## The default story says a reload clears its seeded recent row

- where: packages/ui/src/components/SwatchStrip/SwatchStrip.stories.tsx:46 (Default)
- scenario: Reload the story after applying a color. Its recent row resets to the three seeded colors, although the story description says it starts empty.
- evidence: read
- severity: low
- fix:
- size: line
- cause: description overlooks the store initializer
- confidence: sure

## Current swatch matching can select a different paint before an exact match

- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:110 (SwatchStrip, currentIn)
- scenario: Give a custom palette opaque red followed by `rgb(255 0 0 / 99.9%)`. Applying the translucent swatch and passing its returned value back marks the opaque swatch. The exact translucent option should be current.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first match wins after 8-bit quantization collapses the two paints
- confidence: sure

## Standard's named Green and Orange swatches apply different CSS colors

- where: packages/ui/src/components/SwatchStrip/palettes.ts:27 (STANDARD_PALETTE)
- scenario: Pass `value="green"` or `value="orange"` to a default strip. Standard offers the corresponding labels but marks neither, and selecting those swatches applies `#00ff00ff` and `#ff8800ff`. The named colors described for Standard are `#008000ff` and `#ffa500ff`, the values used under those labels in Basic.
- evidence: read
- severity: low
- fix:
- size: line
- cause: named labels attached to different RGB values
- confidence: sure

## Ring readouts omit partly visible swatches

- where: packages/ui/src/components/SwatchStrip/lab/useRingReading.ts:36 (readRings)
- scenario: Scroll an overflowing palette ring until an end swatch is partly visible. The run fades that swatch and leaves it interactive, but the readout already drops it from the count and geometry. The readout should exclude it once the swatch has scrolled entirely off the ring.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the filter drops both partial and fully past items
- confidence: sure

## An empty recent ring reports a radius of zero

- where: packages/ui/src/components/SwatchStrip/lab/useRingReading.ts:39 (readRings)
- scenario: Set Recent colors to 0 and keep the default arc. The Recent heading still lies on the outer 244 px ring, yet the readout reports radius 0. Use the measured lead when there are no swatches, or show the radius as unavailable.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx
- size: function
- cause: empty swatch mean used as a measured radius
- confidence: sure

## The arc lab describes arrow navigation across rings without the palette boundary

- where: packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx:59 (SwatchArcView)
- scenario: With the default top arc, focus a Recent swatch near the center and press Down toward the Basic ring. The lab says an arrow can move to the next ring, but navigation only considers swatches within the current group. The lab should explain the group boundary.
- evidence: read
- severity: low
- fix:
- size: line
- cause: help text omits the navigation scope
- confidence: sure

## The arc lab permits radii where the palette covers the recent ring's hit targets

- where: packages/ui/src/components/SwatchStrip/lab/SwatchArc.stories.tsx:20 (OnAnArc)
- scenario: Set Box to 200 px and Inset to 80 px with the default swatches and sweep. The outer radius is 20 px, less than the 24 px pitch, so the Basic ring falls back to the Recent ring's path. Bring a recent swatch into view with the keyboard. Basic overflows and its later transparent drag band covers recent swatch centers on that path, taking pointer input meant for the recent swatches. The lab should keep its swatches reachable at selectable settings.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchStrip/lab/swatchArcConfig.ts, packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx
- size: function
- cause: box and inset ranges admit an arc too small for both groups
- confidence: likely

## Applying a recent swatch on an inner ring drops keyboard focus

- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:132 (SwatchStrip)
- scenario: Use a wide arc with at least two recent rings, such as the arc lab with six recent colors and three per ring. Focus a swatch on the second recent ring and press Enter. Applying it records it at the head of the list. Its old button unmounts because the new button belongs to a different ring, leaving focus outside the strip. The applied color should retain keyboard focus at its new position.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: recording reorders the focused color across separate ring subtrees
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
