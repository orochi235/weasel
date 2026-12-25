## Perforated masks away the outer half of its border
- where: packages/ui/src/components/Badge/shapes/Perforated.tsx:51 (PerforatedComponent)
- scenario: Render the default outline perforated badge → the white mask rectangle ends exactly at the stroke centerline, so a 1px outline is clipped to 0.5px even along intact sections between holes. Only the holes should erase the stroke.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mask coverage ends on the stroke centerline
- confidence: sure

## Perforated holes merge even when the pitch is at least a diameter
- where: packages/ui/src/components/Badge/shapes/Perforated.tsx:32 (PerforatedComponent)
- scenario: A badge measuring 24 CSS px tall with holeRadius 6 and holePitch 16 fits one hole at the requested pitch → the two-hole minimum instead puts side holes 12px apart, touching and leaving no intact outline between them. At 22px they overlap. Rounding the ratio up can also produce spacing below the diameter without hitting the two-hole minimum.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: forced minimum and rounded count defeat the pitch floor
- confidence: sure

## Notched squares its documented corner axis ratio
- where: packages/ui/src/components/Badge/shapes/Notched.tsx:16 (notchedPath)
- scenario: Set eccentricity to 2 on a square badge → rx is twice the nominal radius and ry half of it, yielding a 4:1 corner arc instead of the documented rx/ry ratio of 2:1.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/shapes/Notched.test.tsx
- size: function
- cause: reciprocal axis scaling squares the parameter
- confidence: sure

## A flat house roof with overhang retraces both eaves
- where: packages/ui/src/components/Badge/shapes/House.tsx:24 (House.compose)
- scenario: Set peakHeight to 0 and roofOverhang to 10 → the top edge travels out to x=110 and back to x=100, with an equivalent reversal at the left. The stroke draws doubled-back spurs and the composed focus ring or bloat offsets the same segment in opposite directions. A flat roof needs a perimeter with no retraced edges.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sloped-roof vertex sequence used at zero rise
- confidence: sure

## Deep receipt teeth cut through the label area
- where: packages/ui/src/components/Badge/shapes/Receipt.tsx:53 (Receipt.insets)
- scenario: Render a solid receipt badge with a multi-character label and tearDepth 40, inside the documented range → teeth reach roughly 44% of the badge width from each side, but the default side inset remains 6px. The outer letters can lie outside the fill and solid-variant text can lose contrast. The reserved horizontal space should follow the depth of the silhouette.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed pixel insets for a width-relative cutout
- confidence: sure

## The wood silhouette is shorter than an ordinary label
- where: packages/ui/src/components/Badge/shapes/Wood.tsx:3 (Wood)
- scenario: Render a solid wood badge with a 20px-tall label and padding={0} → the 10px top and bottom shape insets make the badge 40px tall, but its wooden fill spans only the middle 16px. The label box crosses both horizontal edges, so taller glyphs or inline icons can protrude through the outline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed vertical insets for a silhouette occupying only 40% of the box
- confidence: sure

## Shape-specific params typecheck when the shape is omitted and are silently ignored
- where: packages/ui/src/components/Badge/shapes/index.ts:27 (BadgeShapeParams)
- scenario: Render <Badge shapeParams={{ teeth: 6 }}>Paid</Badge> → the receipt member of BadgeProps accepts the object because its shape is optional, while runtime selects pill and never uses teeth. Only the default pill branch should accept an omitted shape.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: design
- cause: discriminant optional in every branch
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
<!-- done: 7 findings, files read: 24 -->
