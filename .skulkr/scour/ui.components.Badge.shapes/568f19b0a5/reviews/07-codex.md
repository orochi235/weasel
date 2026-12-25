## Perforated clips the outer half of its border even with the holes turned off
- where: packages/ui/src/components/Badge/shapes/Perforated.tsx:51 (PerforatedComponent)
- scenario: Render an outline badge with holeRadius: 0 and a 2px stroke. The stroke is centered on the rectangle boundary, but the white mask stops at that boundary, so the outer half is invisible even on uninterrupted edges. Turning off the holes should preserve the full border width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/shapes/Perforated.tsx
- size: function
- cause: stroke mask starts with only the interior of the badge visible
- confidence: sure

## Perforations can overlap despite the diameter-based pitch floor
- where: packages/ui/src/components/Badge/shapes/Perforated.tsx:31 (PerforatedComponent)
- scenario: At a measured width of 56px with holeRadius: 6 and holePitch: 12, rounding 56/12 creates five holes across each horizontal edge. Their centers are 11.2px apart, so the 12px holes merge and erase the border between them. The computed minimum pitch of 12px should keep those holes separate.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/shapes/Perforated.tsx
- size: function
- cause: rounding the fitted repeat count upward defeats the pitch floor
- confidence: sure

## Notched treats eccentricity as the square root of the documented radius ratio
- where: packages/ui/src/components/Badge/shapes/Notched.tsx:16 (notchedPath)
- scenario: Set eccentricity: 2 on a square badge to make the horizontal corner radius twice the vertical radius. The code multiplies one radius by two and divides the other by two, producing a 4:1 ratio where the parameter documents 2:1.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/shapes/Notched.tsx
- size: function
- cause: applying the entire axis ratio independently to both axes
- confidence: sure

## Notched erosion reaches maximum corner size before the end of its range
- where: packages/ui/src/components/Badge/shapes/Notched.tsx:37 (Notched.Component)
- scenario: Set eccentricity: 2 and move erosion from 0.5 to 1. Both values draw exactly the same corners even though the documented fraction of maximum corner radius doubles.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/shapes/Notched.tsx
- size: line
- cause: clamping erosion against the eccentricity-dependent maximum instead of scaling that maximum
- confidence: sure

## Wood's label can extend above and below the solid plank
- where: packages/ui/src/components/Badge/shapes/Wood.tsx:28 (Wood)
- scenario: Render a solid wood badge with padding={0} and a three-line, 54px-tall label. The fixed 10px insets make the box 74px tall, but the plank occupies only the central 40% of that box, about 30px. The first and last lines extend outside the solid backing that supplies their text contrast.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/shapes/Wood.tsx
- size: design
- cause: fixed label insets cannot reserve margins proportional to the badge height
- confidence: sure

## Receipt's tear depth can move both edges through the label
- where: packages/ui/src/components/Badge/shapes/Receipt.tsx:53 (Receipt.insets)
- scenario: Render a solid receipt with a wide single-line label, padding={0}, and shapeParams={{teeth: 3, tearDepth: 30}}. The default side insets remain 6px, while the right-hand middle tooth cuts about 30% of the box width into the label at mid-height. The inset should keep the solid backing behind the label as the tear depth increases.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/shapes/Receipt.tsx
- size: design
- cause: label clearance ignores the configurable proportional tear depth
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
