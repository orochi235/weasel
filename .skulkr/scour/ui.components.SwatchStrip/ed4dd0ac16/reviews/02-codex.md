## The default story reloads with three recent colors
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.stories.tsx:46 (Default)
- scenario: Reload the story after applying a swatch. The store loses that interaction and restores the three seeded colors from StripWithField, whereas the story says the recent row starts empty.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story description ignores seeded colors
- confidence: sure

## Nearly opaque recents lose their opacity in the accessible label
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:60 (describeColor)
- scenario: A recent color with value `#ee6c4dfe` has alpha 254/255. The label is just `#ee6c4d`, identical to the fully opaque swatch, although the helper promises opacity for non-opaque colors.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounded opacity used to detect full opacity
- confidence: sure

## Switching palettes on an arc removes the focused picker
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:137 (SwatchStrip)
- scenario: In OnAnArc with Palettes set to Both, focus the palette trigger and switch from Basic to Standard with the keyboard. The ring group's key changes and React unmounts the trigger along with the swatches. Focus cannot stay on the trigger or return to its original DOM node after the popup closes, breaking continued keyboard use from the picker.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selected palette id keys the picker ancestor
- confidence: sure

## Distinct CSS colors can mark the wrong swatch current
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:66 (colorKey)
- scenario: Put `#ff0000` before `rgb(255 0 0 / 99.9%)` in a palette and pass the latter as the current value. The strip marks the opaque swatch because both keys round to `#ff0000ff` and currentIn takes the first match. The exact current color is present and should be marked.
- evidence: read
- severity: low
- fix:
- size: function
- cause: color equality quantizes channels to eight bits
- confidence: sure

## The arc lab shows a zero radius for a ring with no swatches to measure
- where: packages/ui/src/components/SwatchStrip/lab/useRingReading.ts:39 (readRings)
- scenario: Set Recent colors to 0 with the default arc. The Recent heading and empty message still occupy the outer ring at radius 244 px. Its readout displays a radius of 0 px because there are no swatch centers. The radius should be unavailable or measured from a ring item that exists.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx
- size: function
- cause: empty sample mean presented as a measurement
- confidence: sure

## The arc story promises arrow navigation across a boundary the strip cannot cross
- where: packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx:59 (SwatchArcView)
- scenario: On the default top arc, focus a central recent swatch and press Down toward the adjacent palette ring. Arrow navigation only looks up swatches inside the focused swatch's group, so it cannot take the step into the palette. The story promises movement across to the next ring without stating the group boundary.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story omits group-local navigation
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

<!-- done: 6 findings, files read: 10 -->
