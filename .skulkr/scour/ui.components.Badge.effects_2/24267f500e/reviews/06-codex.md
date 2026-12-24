## Zero corner compensation still shortens diagonal spikes under the default scales
- where: packages/ui/src/components/Badge/effects/Spikes.tsx:22 (BadgeSpikesEffectParams)
- scenario: Set cornerCompensation to 0 on a rounded badge and compare spikes centered on horizontal, vertical, and 45° normals. The public description promises constant length at zero, but the default directional scales multiply the peak lengths by 1, 1.4, and 0.5 respectively. Zero disables only curvature-based shortening.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parameter documentation conflates curvature compensation with directional scaling
- confidence: sure

## Sunbeam angle jitter closes the configured gap away from the centerline
- where: packages/ui/src/components/Badge/effects/Sunbeams.tsx:89 (Sunbeams.Component)
- scenario: On a 200 × 40 px badge, set count to 2, angle to 0, gap to 1, and irregularity to 1. The two beams lean by about +3.1° and −2.6°. Their 1 px centerline gap shrinks by roughly 2 px at the top, so the polygons overlap there and stack their opacity. The documented gap between adjacent beams is only maintained at y=50.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent shear applied after spacing the beam centers
- confidence: sure

## Bevel bands cut across sharp corners between perimeter samples
- where: packages/ui/src/components/Badge/effects/bevelBands.ts:121 (bevelBands)
- scenario: Apply bevel to a sharp 101 × 20 px box. The 240 samples are 242/240 px apart, so the first corner at arc length 101 px falls between samples 100 and 101. The bevel's outer edge joins the samples on the top and right with a diagonal chord, leaving a triangle of the badge face uncovered at the corner. The clip path cannot fill in the missing bevel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed arc-length sampling omits outline vertices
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
