## Positive sunbeam angles lean left
- where: packages/ui/src/components/Badge/effects/Sunbeams.tsx:93 (Sunbeams.Component)
- scenario: Set angle to 28° with irregularity 0. The top of each beam moves right and the bottom moves left, so the beam travels left as it descends. The angle option promises rightward lean for positive angles.
- evidence: read
- severity: medium
- size: line
- cause: shear signs reversed
- confidence: sure

## Sunbeam jitter changes the gap between beams
- where: packages/ui/src/components/Badge/effects/Sunbeams.tsx:102 (Sunbeams.Component)
- scenario: Set angle to 0, irregularity to 1 and gap to 0 on a two-beam badge. The two edges touch at mid-height, but the first and second angles jitter to about +3° and −3° respectively, so the edges overlap above the midpoint and separate below it. The configured gap is preserved only at the midpoint despite the spacing guarantee in the implementation.
- evidence: read
- severity: low
- size: design
- cause: independent shears applied after gap calculation
- confidence: sure

## Bevel bands leave bare wedges at polygon vertices
- where: packages/ui/src/components/Badge/effects/bevelBands.ts:122 (bevelBands)
- scenario: Apply a bevel to a triangle with unequal side lengths, so a vertex falls between two of the 240 perimeter samples. The outer edge of the band joins those samples with a chord inside the triangle. The wedge between the chord and the two real edges receives no bevel, even when they belong to different bands.
- evidence: read
- severity: low
- size: design
- cause: uniform perimeter sampling omits polygon vertices
- confidence: sure

## The glass highlight cuts across an upward-facing polygon tip
- where: packages/ui/src/components/Badge/effects/glassStrokes.tsx:63 (upwardRunPaths)
- scenario: Put Aqua on a triangle with a top tip and rotate it slightly so that both sides at the tip still face upward and the tip falls between sample positions. Both samples belong to one run, but the bezel connects them directly across the face instead of following the two edges through the tip. The dark rim still follows the tip.
- evidence: read
- severity: low
- size: design
- cause: run sampling refines normal sign changes only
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
