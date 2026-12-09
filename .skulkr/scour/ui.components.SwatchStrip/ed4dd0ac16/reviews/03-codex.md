## A nearly opaque swatch loses its opacity in the accessible label
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:60 (describeColor)
- scenario: Record `#ff0000fe` in the recent colors store. The swatch is translucent, but its accessible label reads only `#ff0000`. The label should convey the alpha channel for every translucent swatch.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounded percentage doubles as the opacity test
- confidence: sure

## A blank value can mark an unrelated blank swatch current
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:71 (same)
- scenario: A caller with a blank color field passes `value=""` and supplies a palette with a whitespace-valued swatch from editable palette data. Both strings normalize to the missing-key sentinel, so the whitespace swatch is marked current. An unresolved color should leave the strip without a current swatch.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing keys compared as equal
- confidence: sure

## The default story claims a reload starts with no recent colors
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.stories.tsx:46 (Default)
- scenario: Apply a color and reload the story. The initializer seeds three recent colors again, so the row starts with the demo colors. The story should describe the reset to its seeded list.
- evidence: read
- severity: low
- fix:
- size: line
- cause: description omits store seeding
- confidence: sure

## Changing palettes on a curve replaces the focused picker
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:137 (SwatchStrip)
- scenario: In the arc lab, offer both palettes, focus the Palette trigger with Tab, and change from Basic to Standard with a closed-trigger arrow key. The palette ID changes the ring group's React key, replacing the trigger along with the swatches. Keyboard focus should stay on the picker, as it does in the flat strip where only the grid is keyed by palette.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: palette-dependent key also encloses the picker
- confidence: sure

## Fractional CSS colors can mark a different swatch current
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:66 (colorKey)
- scenario: Offer a palette with `rgb(255 0 0 / 50%)` first and `rgb(255 0 0 / 50.1%)` second, then apply the second. Both alpha values round to byte 128, so the current mark lands on the first swatch despite the second being an exact match for the applied value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: byte rounding before selecting the matching swatch
- confidence: sure

## Equivalent spellings of currentColor fail to match
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:66 (colorKey)
- scenario: A custom palette uses `currentColor` and the caller passes the equivalent CSS keyword `currentcolor` as the value. The CSS keyword is case-insensitive, but the paint parser falls back to a case-sensitive string comparison and the swatch receives no current mark.
- evidence: read
- severity: low
- fix:
- size: function
- cause: verbatim fallback for an unparsed CSS keyword
- confidence: sure

## The arc lab reports a zero radius for an empty outer ring
- where: packages/ui/src/components/SwatchStrip/lab/useRingReading.ts:39 (readRings)
- scenario: Set Recent colors to 0 with the otherwise default arc controls. The recent heading and empty message still occupy the outer ring, but the readout gives it a radius of 0 px because there are no swatch centers. The readout should show the ring's radius from its lead or indicate that the swatch radius is unavailable.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx
- size: function
- cause: empty sample represented as a zero measurement
- confidence: sure

## Arc readouts label the full spread as a plus-or-minus distance
- where: packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx:15 (ringRows)
- scenario: If adjacent steps measure 20 and 22 px, the row displays 21 ±2 px. The measured steps are 1 px either side of the mean. The readout should name the 2 px spread explicitly or show the actual deviation from the mean. The radius field has the same issue.
- evidence: read
- severity: low
- fix:
- size: line
- cause: range formatted as deviation from the mean
- confidence: sure

## The arc lab implies arrow navigation crosses palette groups
- where: packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx:59 (SwatchArcView)
- scenario: With recent swatches above the Basic palette on a centered top arc, focus a middle recent swatch and press Down toward the next ring. The arrow search only sees swatches in the recent group, so it cannot reach the Basic ring. The note should specify that moving to the next ring works within a group.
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
