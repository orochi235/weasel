## Perforated outlines lose the outside half of their stroke
- where: packages/ui/src/components/Badge/shapes/Perforated.tsx:51 (PerforatedComponent)
- scenario: An outline perforated badge with holeRadius 0 should have the same full-width rectangular stroke as a square badge with erosion 0. Its mask is white only inside the rectangle, so even with no holes the outer half of the centered stroke disappears.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mask's white backing stops at the stroke centerline
- confidence: sure

## Perforated holes merge even when pitch is set to one hole diameter
- where: packages/ui/src/components/Badge/shapes/Perforated.tsx:32 (PerforatedComponent)
- scenario: On a 65 px wide badge with holeRadius 4 and holePitch 8, the top row gets eight holes only 8.125 px apart, but at 63 px it still gets eight and they overlap at 7.875 px apart. On an 18 px high badge with holeRadius 5 and holePitch 10, two side holes likewise overlap at 9 px apart. The effective spacing should stay at least one diameter as the box resizes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rounding and an unconditional two-hole minimum defeat the pitch floor
- confidence: sure

## Notched corner arcs square the documented radius ratio
- where: packages/ui/src/components/Badge/shapes/Notched.tsx:14 (notchedPath)
- scenario: A caller sets eccentricity to 2 to get twice as much horizontal radius as vertical radius, as the field's rx/ry documentation specifies. Multiplying one radius by 2 and dividing the other by 2 produces a ratio of 4. The existing test explicitly expects that squared ratio, so the public contract and the tested behavior disagree.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/shapes/Notched.test.tsx if preserving the documented ratio
- size: line
- cause: documented ratio applied as reciprocal axis multipliers
- confidence: sure

## Notched erosion stops changing the outline before its documented maximum
- where: packages/ui/src/components/Badge/shapes/Notched.tsx:37 (Notched.Component)
- scenario: With eccentricity 2, erosion values 0.5 and 1 produce identical paths. The documented fraction of maximum corner radius should still change the notch over that part of the range.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fraction clamped to the feasible radius instead of scaling it
- confidence: sure

## Receipt tears cut into the label area as the badge gets wider
- where: packages/ui/src/components/Badge/shapes/Receipt.tsx:53 (Receipt.insets)
- scenario: A receipt badge with tearDepth 20 and a single-line label that brings its box to 150 px wide has teeth that reach about 33 px in at ordinary heights across the label. The default side inset is only 6 px plus ordinary badge padding, so label edges can sit on the unfilled side of the tear. The reserved space should track the rendered tear.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed pixel padding for a tear sized as a fraction of badge width
- confidence: sure

## Sparkler focus rings can merge with the body stroke on compact badges
- where: packages/ui/src/components/Badge/shapes/Sparkler.tsx:45 (Sparkler.Component)
- scenario: A 24 px high solid sparkler badge with a default 1 px body stroke has at most 0.96 px vertical displacement between corresponding body and focus vertices near the top. The 2 px focus stroke and 1 px body stroke overlap there. A visibly separate keyboard focus ring needs a gap measured in CSS pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus offset expressed in stretched viewBox radii
- confidence: sure

## Starburst focus rings can merge with the body stroke on compact badges
- where: packages/ui/src/components/Badge/shapes/Starburst.tsx:66 (Starburst.Component)
- scenario: At 32 px high with the default stroke widths, even the 4-unit outward tip displacement gives at most 1.28 px of vertical separation at the top. The body and focus strokes together require at least 1.5 px between centerlines there, so the focus outline merges into the body instead of remaining separate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus offset expressed in stretched viewBox radii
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
