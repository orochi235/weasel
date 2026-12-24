## A crawling spike changes height as its center passes between outline samples
- where: packages/ui/src/components/Badge/effects/Spikes.tsx:61 (Spikes.offsetAt)
- scenario: On a badge with a 450 CSS px perimeter, use the story's 48 spikes, 3 px base width and 10 px length, and crawl across a flat horizontal edge. The half-base is 1.5 px and the rendered path samples every 0.75 px. The tallest point alternates between full height and 75% height as the center moves from a sample to halfway between two samples. The teeth visibly pulse during a constant-length crawl with zero irregularity.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/composeOutline.ts
- size: design
- cause: fixed perimeter sampling omits moving spike peaks
- confidence: sure

## Bevel bands cut across the tips of narrow spikes
- where: packages/ui/src/components/Badge/effects/bevelBands.ts:122 (bevelBands)
- scenario: Stack a bevel over the story's 60 long spikes with 2.5 px bases on a badge with a 450 CSS px perimeter. The face path samples every 0.75 px, while the bevel samples every 1.875 px and connects its outer samples directly. When a face sample hits a spike tip between two bevel samples, the bevel cuts across the spike and leaves the tip bare instead of following the face edge.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: bevel independently resamples the rendered perimeter
- confidence: sure

## The glass bezel bridges over peaks on upward-facing spike flanks
- where: packages/ui/src/components/Badge/effects/glassStrokes.tsx:63 (upwardRunPaths)
- scenario: Layer aqua over narrow spikes along a flat top edge. Both flanks of a triangular spike on that edge have upward-pointing normals, so they form one bezel run. A spike tip that falls on a face sample between two bezel samples is replaced by a straight chord in the bezel. The highlight crosses the spike face below the tip instead of tracing the edge.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: up-run sampling omits rendered outline vertices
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
