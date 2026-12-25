## Perforated badges mask away the outer half of their outline
- where: packages/ui/src/components/Badge/shapes/Perforated.tsx:61 (PerforatedComponent)
- scenario: Render an outline badge with holeRadius 0. The white mask covers only the interior of the rectangle, so the outward half of the centered stroke disappears even with no holes. The intact edges should retain the full configured stroke width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/shapes/Perforated.tsx
- size: line
- cause: mask coverage ends at stroke centerline
- confidence: sure

## Notched eccentricity is applied twice
- where: packages/ui/src/components/Badge/shapes/Notched.tsx:19 (notchedPath)
- scenario: Set eccentricity to 2 and keep the default erosion. The generated radii are 27.44 and 6.86 in viewBox units, a ratio of 4 on a square badge. The parameter documents an rx/ry ratio of 2.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/shapes/Notched.tsx
- size: function
- cause: reciprocal scaling of both radii squares the requested ratio
- confidence: sure

## Perforation spacing can put holes closer than their diameter
- where: packages/ui/src/components/Badge/shapes/Perforated.tsx:32 (PerforatedComponent)
- scenario: On a badge 60 CSS px wide, set holeRadius to 8 and holePitch to 11, both available in the UI Lab. The target pitch becomes 16, but rounding 60/16 to four holes places their centers 15 CSS px apart. The holes merge despite the documented minimum of one diameter.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/shapes/Perforated.tsx
- size: function
- cause: rounded repeat count and a two-hole minimum override the spacing bound
- confidence: sure

## Solid wood badges hide their grain and knots
- where: packages/ui/src/components/Badge/shapes/Wood.tsx:13 (Wood.Component)
- scenario: Select the wood shape and solid variant. The grain paths and knot ellipses use badge-stroke, whose color is the same as the solid body fill. Their reduced opacity over that fill still produces the same color, making the wood details invisible.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.module.css
- size: function
- cause: interior details share the solid fill color
- confidence: sure

## Receipt teeth can cut into long labels
- where: packages/ui/src/components/Badge/shapes/Receipt.tsx:53 (Receipt.insets)
- scenario: Put a long single-line label on a solid receipt badge and set tearDepth to 12, as the UI Lab permits. A near-maximum tooth on a 240 CSS px badge reaches about 31 CSS px inward, while default side padding adds only six pixels of shape inset to the size padding. The cutout enters the label area, removing its solid background and potentially its contrast.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/shapes/Receipt.tsx, packages/ui/src/components/Badge/composeSpec.ts
- size: design
- cause: fixed pixel insets ignore width-relative tooth depth
- confidence: sure

## Files read

packages/ui/src/components/Badge/shapes/Beavis.tsx
packages/ui/src/components/Badge/shapes/Cloud.tsx
packages/ui/src/components/Badge/shapes/Coffin.tsx
packages/ui/src/components/Badge/shapes/Crest.tsx
packages/ui/src/components/Badge/shapes/Hexagon.tsx
packages/ui/src/components/Badge/shapes/House.tsx
packages/ui/src/components/Badge/shapes/Notched.tsx
packages/ui/src/components/Badge/shapes/Perforated.tsx
packages/ui/src/components/Badge/shapes/Pill.tsx
packages/ui/src/components/Badge/shapes/Plain.tsx
packages/ui/src/components/Badge/shapes/Plaque.tsx
packages/ui/src/components/Badge/shapes/Postage.tsx
packages/ui/src/components/Badge/shapes/Quatrefoil.tsx
packages/ui/src/components/Badge/shapes/Receipt.tsx
packages/ui/src/components/Badge/shapes/Ribbon.tsx
packages/ui/src/components/Badge/shapes/Scalloped.tsx
packages/ui/src/components/Badge/shapes/Shield.tsx
packages/ui/src/components/Badge/shapes/Sparkler.tsx
packages/ui/src/components/Badge/shapes/Square.tsx
packages/ui/src/components/Badge/shapes/Starburst.tsx
packages/ui/src/components/Badge/shapes/Urn.tsx
packages/ui/src/components/Badge/shapes/Wood.tsx
packages/ui/src/components/Badge/shapes/index.ts
packages/ui/src/components/Badge/shapes/params.ts

<!-- done: 5 findings, files read: 24 -->
