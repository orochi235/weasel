## Perforated outlines lose the outside half of their stroke
- where: packages/ui/src/components/Badge/shapes/Perforated.tsx:50 (PerforatedComponent)
- scenario: An outline badge with holeRadius set to 0 still shows only the inside half of its configured stroke, because the mask is opaque only inside the rectangle. A centered stroke should retain its full width wherever there is no hole.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mask backing stops at the stroke centerline
- confidence: sure

## Perforations overlap despite the diameter-based pitch bound
- where: packages/ui/src/components/Badge/shapes/Perforated.tsx:30 (PerforatedComponent)
- scenario: A 25 px wide badge with holeRadius 5 and holePitch 10 rounds 2.5 to three holes, spacing them 8.33 px apart. Adjacent 10 px holes merge and erase the edge between them despite the bound intended to keep them separated.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rounded count and two-hole minimum defeat minimum pitch
- confidence: sure

## Notched corners apply the square of the requested eccentricity
- where: packages/ui/src/components/Badge/shapes/Notched.tsx:15 (notchedPath)
- scenario: On a square badge, eccentricity 2 gives rx = 2r and ry = r/2, so the arc has a 4:1 radius ratio. The public parameter documents a 2:1 ratio for that input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reciprocal scaling on both axes squares the ratio
- confidence: sure

## Wood's fill does not grow enough to enclose taller content
- where: packages/ui/src/components/Badge/shapes/Wood.tsx:3 (Wood)
- scenario: A solid wood badge containing a 24 px tall inline icon with default md padding gets about 50 px of box height, but its fill spans only the middle 40%, about 20 px. The icon protrudes above and below the fill. Increasing the content height increases the undrawn bands as well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fractional body height paired with fixed pixel insets
- confidence: sure

## Deep receipt tears cut through label space
- where: packages/ui/src/components/Badge/shapes/Receipt.tsx:53 (Receipt.insets)
- scenario: Set tearDepth to its documented maximum of 45 on a 120 px wide solid receipt badge. The deepest tears cut nearly 59 px in from each side, but the default md label starts 16 px in. Ordinary long labels cross the cutouts because changing tearDepth leaves the content insets fixed.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: viewBox tear depth and CSS content insets are independent
- confidence: sure

## Vertical writing swaps the axes used to draw circular holes and corners
- where: packages/ui/src/components/Badge/shapes/Perforated.tsx:29 (PerforatedComponent), packages/ui/src/components/Badge/shapes/Shield.tsx:37 (ShieldComponent)
- scenario: A badge with style writingMode vertical-rl and a 30 × 90 px SVG first measures physical width and height correctly. Once the resize observer reports logical inline and block sizes, these renderers use 90 as width and 30 as height. Perforated holes become tall ellipses and their edge counts swap. Shield's rounded corners also become elliptical despite the aspect correction.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useSvgBox.ts
- size: line
- cause: logical observer dimensions interpreted as physical dimensions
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

<!-- done: 6 findings, files read: 24 -->
