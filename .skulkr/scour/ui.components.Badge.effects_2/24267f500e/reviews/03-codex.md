## Sheen still shades the badge at zero intensity
- where: packages/ui/src/components/Badge/effects/Sheen.tsx:41 (Sheen.Component)
- scenario: A solid badge with a sheen at intensity 0 still has black and white shading near the middle of its face. Both interior stops keep 4% opacity, even though intensity specifies the peak opacity.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed interior stop opacities
- confidence: sure

## Adjacent bevel shades overlap on square corners
- where: packages/ui/src/components/Badge/effects/bevelBands.ts:34 (bevelBands)
- scenario: On a 200 × 30 CSS px square-cornered badge with the default 6 px bevel, the last top sample is near (199.33, 0) and the first right sample is near (200, 1.25). Their insets are near (199.33, 6) and (194, 1.25). The diagonal joining those inner samples leaves (195, 3) inside both the top and right bands. Both shades paint that point even though the bands are supposed to partition the bevel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent normal offsets without an inset corner join
- confidence: sure

## Narrow spikes can disappear together as they crawl
- where: packages/ui/src/components/Badge/effects/Spikes.tsx:53 (Spikes.offsetAt)
- scenario: A 300 × 30 CSS px rectangular badge with 60 spikes and baseWidth 0.8 has centers 11 px apart. The composed outline samples every 1.1 px. At phase 0.05 every center is halfway between samples, 0.55 px from the nearest sample, beyond the 0.4 px half-base. The outline is flat at that phase and shows spikes at phase 0.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/composeOutline.ts
- size: design
- cause: uniform outline sampling can miss every spike footprint
- confidence: sure

## Dense spikes do not return to the outline between neighbors
- where: packages/ui/src/components/Badge/effects/Spikes.tsx:51 (Spikes.offsetAt)
- scenario: With 256 spikes on an outline 48 CSS px long, a midpoint between adjacent spikes is 0.09375 px from each center. The 0.1 px half-base floor makes the triangular envelope positive even there. With irregularity enabled the displacement also jumps when the nearest index switches because the two lengths differ.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed minimum half-base exceeds half the repeat spacing
- confidence: sure

## Sunbeam width jitter can erase a positive gap
- where: packages/ui/src/components/Badge/effects/Sunbeams.tsx:103 (Sunbeams.Component)
- scenario: With width 18, gap 2 and irregularity 1, the first beam is about 23.22 px wide but the next starts 20 px away at the badge's centerline. The beams overlap by about 3.22 px there and their opacities stack where the caller specified a 2 px gap.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cursor advances by nominal width after drawing a jittered width
- confidence: sure

## An upward-facing segment can lose its glass bezel
- where: packages/ui/src/components/Badge/effects/glassStrokes.tsx:40 (upwardRunPaths)
- scenario: A long polygon silhouette with a short upward-facing edge between two non-upward-facing edges can have exactly one of the 240 perimeter samples on that edge. For example, on a 480 px perimeter a 1.5 px edge containing a sample strictly inside and no adjacent sample forms a one-point run. Aqua and Metal omit its bezel entirely even with a positive bezel width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed sampling and discarded single-point runs
- confidence: sure

## Badge effect types allow parameters for a different effect
- where: packages/ui/src/components/Badge/effects/index.ts:68 (BadgeEffectSpec)
- scenario: A TypeScript caller can pass effects={[{ type: 'shadow', params: { intensity: 0 } }]}. The default generic makes params a union that accepts intensity through Sheen, so the caller gets a default-opacity shadow with no diagnostic.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: effect name and parameter unions are independent
- confidence: sure

## Invalid light corners can throw while formatting the diagnostic
- where: packages/ui/src/components/Badge/effects/lightCorner.ts:8 (lightCorner)
- scenario: A JavaScript caller passes lightFrom: 1n to Sheen. The membership check rejects it, then JSON.stringify throws a TypeError before the promised RangeError naming the effect can be constructed. A cyclic object has the same failure.
- evidence: read
- severity: low
- fix:
- size: line
- cause: error formatting assumes JSON-serializable input
- confidence: sure

## Null tint values pass validation and generate invalid paint
- where: packages/ui/src/components/Badge/effects/mixPercent.ts:3 (mixPercent)
- scenario: A JavaScript caller loads an Aqua effect with equatorTint: null from JSON. Default merging preserves null, and the numeric comparisons coerce it to zero, so mixPercent returns null. Aqua interpolates that into a color-mix percentage as null%, which the browser rejects instead of receiving a valid percentage or the documented RangeError.
- evidence: read
- severity: low
- fix:
- size: line
- cause: coercive bounds check accepts non-numbers
- confidence: sure

## A bevel wider than the badge's inradius folds across the face
- where: packages/ui/src/components/Badge/effects/bevelBands.ts:34 (bevelBands)
- scenario: On a 30 px round badge, a 20 px bevel pushes the inner edge 5 px past the center to the opposite side. Shade bands cross into the opposite side of the face and overlap each other. The available inset is exhausted at the center, where the bands should meet.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: inward offsets continue past the medial axis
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

<!-- done: 10 findings, files read: 12 -->
