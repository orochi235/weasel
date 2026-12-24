## Sunbeam angle jitter can overlap beams with a positive gap
- where: packages/ui/src/components/Badge/effects/Sunbeams.tsx:88 (Sunbeams.Component)
- scenario: On a 30 px tall badge, use count 2, gap 1, angle 0, and irregularity 1. The first two angles are about +3° and −2.6°. At the top, their edges move toward each other by about 1.5 px combined, consuming the 1 px gap and overlapping. The configured positive gap should separate adjacent beams across the face.
- evidence: read
- severity: low
- size: function
- cause: independent shears applied after gap placement
- confidence: sure

## Bevel bands overlap at sharp corners
- where: packages/ui/src/components/Badge/effects/bevelBands.ts:115 (bevelBands)
- scenario: Draw a 6 px bevel on a 100 × 20 CSS px square-corner rounded-rect. At the top-right transition the inset lines intersect at (94, 6). The first right-side inner point is replaced by that intersection, but the next right-side point is still near (94, 1). The right band's inner boundary doubles back toward the top, and the corner triangle crosses into the top band's area instead of partitioning the bevel along a shared seam.
- evidence: read
- severity: medium
- size: function
- cause: seam miter replaces one point without trimming adjacent inset segments
- confidence: sure

## Glass bezel sampling misses upward-facing spike flanks
- where: packages/ui/src/components/Badge/effects/glassStrokes.tsx:36 (upwardRunPaths)
- scenario: Layer aqua over a square-corner rounded-rect with 240 spikes and crawl enabled. Along a straight vertical side the bezel samples once per spike period, always at the same phase. At phases where those samples land on downward-facing flanks, the upward-facing flanks between samples produce no bezel paths. At the opposite phase one long run bridges the downward-facing intervals. The highlight should follow the upward-facing flanks in both cases.
- evidence: read
- severity: low
- size: function
- cause: fixed sample spacing aliases the outline's repeat period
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

<!-- done: 3 findings, files read: 12 -->
