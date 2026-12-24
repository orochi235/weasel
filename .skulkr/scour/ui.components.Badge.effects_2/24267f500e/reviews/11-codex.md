## Positive sunbeam angles shear toward the left as they descend
- where: packages/ui/src/components/Badge/effects/Sunbeams.tsx:91 (Sunbeams.Component)
- scenario: Set angle to 30 degrees with irregularity 0 → the top gets a positive x shift and the bottom a negative x shift, so the beam moves left from top to bottom despite the documented rightward direction.
- evidence: read
- severity: low
- size: line
- cause: reversed shear signs
- confidence: sure

## Dense spikes pulse in height as the pattern crawls
- where: packages/ui/src/components/Badge/effects/Spikes.tsx:57 (Spikes.offsetAt)
- scenario: Set count to 200, baseWidth to 1, and cornerCompensation to 0 on a badge with a flat edge and animate phase → each spike step spans exactly three of the 600 outline intervals and the half-base is capped at 1.5 intervals. At phase 0 the sampled tip reaches its full height, while at phase 0.5 its two highest vertices reach only two thirds of that height and form a flat top. The whole run pulses even with irregularity 0 and a constant normal.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/composeOutline.ts
- size: design
- cause: uniform outline sampling omits spike centers
- confidence: sure

## Bevel bands leave unpainted wedges at sharp convex corners
- where: packages/ui/src/components/Badge/effects/bevelBands.ts:100 (bevelBands)
- scenario: Apply bevel to a 160 × 24 CSS px flat powerline base → its top-right vertex at arc length 160 falls between the 104th and 105th samples of the 368 px perimeter. The band's outer edge joins those samples with a diagonal inside the rectangle, leaving a wedge of plain face between the bevel and the actual corner. Mitering the inner seam does not recover the omitted outer vertex.
- evidence: read
- severity: low
- size: design
- cause: perimeter vertices omitted from band boundaries
- confidence: sure

## The glass highlight cuts across chamfer corners
- where: packages/ui/src/components/Badge/effects/glassStrokes.tsx:63 (upwardRunPaths)
- scenario: Apply aqua to a 160 × 24 CSS px chamfered rectangle with a 6 px chamfer → the top edge ends at arc length 148, between samples on the roughly 354 px perimeter. The top and upper-right chamfer both face upward, so the run draws one chord across their junction inside the face instead of following the two edges. Boundary bisection only runs when the normal changes between upward and non-upward.
- evidence: read
- severity: low
- size: design
- cause: upward runs omit internal vertices
- confidence: sure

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
