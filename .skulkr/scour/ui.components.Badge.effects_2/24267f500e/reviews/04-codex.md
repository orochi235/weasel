## Sheen still shades the badge at zero intensity
- where: packages/ui/src/components/Badge/effects/Sheen.tsx:41 (Component)
- scenario: Set sheen intensity to 0 on a solid badge. The middle of the badge still gets black and white shading, and the gradient exceeds the requested peak. The entire overlay should be transparent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed intermediate stop opacities
- confidence: sure

## Width jitter makes sunbeams overlap even with a positive gap
- where: packages/ui/src/components/Badge/effects/Sunbeams.tsx:103 (Component)
- scenario: Set angle to 0, width to 18, gap to 2 and irregularity to 1. The first beam is about 23.2 CSS px wide and the second starts 20 CSS px after the first, so they overlap by about 3.2 px and produce a brighter stripe. The documented 2 px gap should separate them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: beam placement advances by nominal width
- confidence: sure

## Bevel bands overpaint each other at sharp corners
- where: packages/ui/src/components/Badge/effects/bevelBands.ts:34 (bevelBands)
- scenario: Apply the default 6 px bevel to an unrounded 100×100 square. Near the upper right corner the top-edge band reaches down 6 px and the right-edge band reaches left 6 px, so a point such as (97, 4) is inside both bands. The bands should meet at a single seam with a single shade on either side.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: independent normal offsets at a corner
- confidence: sure

## Irregular crawling spikes change lengths abruptly at each phase wrap
- where: packages/ui/src/components/Badge/effects/bumps.ts:21 (nearestBump)
- scenario: Enable crawl on a badge with spikes and irregularity 1. As phase approaches 1, spike index 0 approaches the center at one step along the perimeter. As phase wraps to 0, index 1 takes its place at the same center and gives it a different length. This repeats at every spike simultaneously, interrupting the continuous crawl.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useCrawlPhase.ts, packages/ui/src/components/Badge/effects/Spikes.tsx, packages/ui/src/components/Badge/effects/Bites.tsx, packages/ui/src/components/Badge/effects/Puffs.tsx, packages/ui/src/components/Badge/effects/Scallops.tsx
- size: design
- cause: phase wraps after one spacing while wobble is indexed across the full perimeter
- confidence: sure

## Fixed outline sampling can erase all narrow spikes at a valid crawl phase
- where: packages/ui/src/components/Badge/effects/Spikes.tsx:53 (offsetAt)
- scenario: On a 400 CSS px perimeter, set count to 200 and baseWidth to 0.5 px. At phase 0.5, all spike centers are at odd CSS px while the rendered outline samples every two-thirds of a pixel. The nearest sample is one-third of a pixel from each center, beyond the quarter-pixel half-base, so every spike disappears until the phase advances.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/composeOutline.ts
- size: design
- cause: outline sampling skips the entire spike footprint
- confidence: sure

## A range ending at 1 excludes its endpoint at the perimeter seam
- where: packages/ui/src/components/Badge/effects/rangeMask.ts:15 (rangeMask)
- scenario: With range [0.75, 1] and phase 0, a spike centered at the closing point is enabled immediately before the seam but disabled at the center itself. The endpoint should be included just as it is for an interval ending elsewhere. Normalizing the sample first makes the endpoint compare as 0 instead of 1.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inclusive comparison ignores the seam's equivalent coordinate
- confidence: sure

## Null tint values pass validation and produce invalid SVG paint
- where: packages/ui/src/components/Badge/effects/mixPercent.ts:3 (mixPercent)
- scenario: Load a saved badge configuration containing an aqua effect with equatorTint set to null. The default merge preserves null, and the relational comparisons coerce it to 0. The function then returns null itself, and Aqua emits a color-mix containing null%, which the browser cannot use. The validator should reject the invalid value with its documented parameter-specific RangeError.
- evidence: read
- severity: low
- fix:
- size: line
- cause: coercive range check returns the uncoerced value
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

<!-- done: 7 findings, files read: 12 -->
