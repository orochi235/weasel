## Positive sunbeam angles lean left as the beams descend
- where: packages/ui/src/components/Badge/effects/Sunbeams.tsx:93 (Sunbeams.Component)
- scenario: Set angle to 28 and irregularity to 0. Each beam's top edge moves right and its bottom edge moves left, so its x coordinate decreases as screen y increases. The parameter documents a rightward lean for positive angles.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Sunbeams.tsx
- size: line
- cause: reversed shear sign
- confidence: sure

## Corner compensation bows the sides of a triangular spike
- where: packages/ui/src/components/Badge/effects/Spikes.tsx:92 (Spikes.offsetAt)
- scenario: Put the default spikes on a rounded badge with a spike centered on a corner arc. At half the distance from its center to its base edge, the displacement is greater than half the compensated peak. The denominator shrinks along with the ramp, so the stated triangular profile becomes bowed wherever compensation applies.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Spikes.tsx
- size: line
- cause: curvature compensation applied to the ramped height
- confidence: sure

## Bevel bands cut across square corners between sample positions
- where: packages/ui/src/components/Badge/effects/bevelBands.ts:100 (bevelBands)
- scenario: Bevel a 497 × 43 CSS px square-cornered rectangle. The 4.5 px sample step brackets the top-right vertex at perimeter positions 495 and 499.5. The band joins those two points with a diagonal chord, leaving an unshaded triangle at the vertex inside the body clip. The inner miter cannot restore the missing outer vertex.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/bevelBands.ts
- size: function
- cause: outer band path omits vertices between samples
- confidence: sure

## The glass bezel can miss the upward faces of repeated spikes
- where: packages/ui/src/components/Badge/effects/glassStrokes.tsx:36 (upwardRunPaths)
- scenario: Stack aqua over 240 evenly spaced spikes at phase zero on a rectangular badge. On straight vertical edges the bezel samples are spaced exactly one spike apart and land at the spike centers, where the symmetric peak has a horizontal normal. The upward-facing flank between peaks can go undetected along the whole edge. The bisection only runs after a sampled normal points up.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/glassStrokes.tsx
- size: function
- cause: fixed sampling grid aliases the spike pitch
- confidence: likely

## Files read

packages/ui/src/components/Badge/effects/Shadow.tsx
packages/ui/src/components/Badge/effects/Sheen.tsx
packages/ui/src/components/Badge/effects/Spikes.tsx
packages/ui/src/components/Badge/effects/Sunbeams.tsx
packages/ui/src/components/Badge/effects/Woodgrain.tsx
packages/ui/src/components/Badge/effects/bevelBands.ts
packages/ui/src/components/Badge/effects/bumps.ts
packages/ui/src/components/Badge/effects/glassStrokes.tsx
packages/ui/src/components/Badge/effects/index.ts
packages/ui/src/components/Badge/effects/lightCorner.ts
packages/ui/src/components/Badge/effects/mixPercent.ts
packages/ui/src/components/Badge/effects/rangeMask.ts

<!-- done: 4 findings, files read: 12 -->
