## The default story reloads with three seeded recent colors
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.stories.tsx:46 (Default)
- scenario: Reload the default story → the initializer records three colors before the strip renders, although the story documentation says the recent list starts empty.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale story description
- confidence: sure

## Nearly opaque swatches lose their opacity in the accessible label
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:60 (describeColor)
- scenario: Record #ff0000fe in recent colors → the alpha byte is 254 and the swatch is translucent, but rounding gives 100 and the label drops opacity entirely. The label should identify the swatch as translucent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounded alpha used to test opacity
- confidence: sure

## Equivalent CSS colors can leave the selected swatch unmarked
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:64 (colorKey)
- scenario: Pass value="hwb(0 0% 0%)" with the built-in palette → the current color is pure red, but the Red swatch receives no current mark. The paint parser rejects the valid CSS hwb() syntax and the fallback compares its literal spelling against the palette's hex key.
- evidence: read
- severity: low
- fix: packages/paint/src/color.ts
- size: function
- cause: color-key fallback uses literal spelling
- confidence: sure

## The arc readout reports zero radius when no swatch can be measured
- where: packages/ui/src/components/SwatchStrip/lab/useRingReading.ts:39 (readRings)
- scenario: Set Recent colors to 0 in the arc lab → the Recent heading and its empty message still lie on the outer arc, but the Rings panel reports radius 0 and step 0 for that ring. A ring with no measured swatch centers has no swatch radius or step measurement, and the heading still provides a point on the ring.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx
- size: function
- cause: empty measurement sets default to zero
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
<!-- done: 4 findings, files read: 10 -->
