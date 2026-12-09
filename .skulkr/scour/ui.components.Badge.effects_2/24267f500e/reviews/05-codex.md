## Sheen still tints the badge at zero intensity
- where: packages/ui/src/components/Badge/effects/Sheen.tsx:40 (Sheen.Component)
- scenario: Set `intensity: 0` on a solid badge → the interior gradient stops still paint 4% black and white. Zero peak opacity should make the whole gradient transparent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed intermediate stop opacities
- confidence: sure

## Zero-width spikes still protrude
- where: packages/ui/src/components/Badge/effects/Spikes.tsx:51 (Spikes.offsetAt)
- scenario: Animate a visible spike pattern's `baseWidth` down to zero → each spike keeps a 0.2 CSS px footprint and its center keeps the configured length. A zero-width spike should leave the outline flat.
- evidence: read
- severity: low
- fix:
- size: line
- cause: positive minimum half-width
- confidence: sure

## Irregular sunbeams overlap despite a positive gap
- where: packages/ui/src/components/Badge/effects/Sunbeams.tsx:103 (Sunbeams.Component)
- scenario: Set `count: 2, width: 20, gap: 2, angle: 0, irregularity: 1` on a wide solid badge → at the horizontal midpoint the first beam is about 25.8 CSS px wide and the second starts 22 px after the first. The two beams overlap by about 3.8 px, producing a brighter overlap where the documented 2 px gap should be.
- evidence: read
- severity: low
- fix:
- size: function
- cause: beam spacing advances by nominal width
- confidence: sure

## Wide bevels paint overlapping highlight and shadow bands
- where: packages/ui/src/components/Badge/effects/bevelBands.ts:34 (bevelBands)
- scenario: On a long 20 CSS px tall capsule, set `bevelWidth: 12` → along the straight middle the top band extends from y=0 to y=12 and the bottom band extends from y=20 to y=8. Both bands paint the same central 4 px strip, so render order determines its shade. The bevel bands should meet without overlapping.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: inward bands extend past the local medial axis
- confidence: sure

## Badge effect types accept parameters belonging to another effect
- where: packages/ui/src/components/Badge/effects/index.ts:66 (BadgeEffectSpec)
- scenario: Pass `effects={[{ type: 'shadow', params: { opacity: 0.4, count: 12 } }]}` to Badge → TypeScript accepts the params as a sunbeams parameter object, and the shadow renderer silently ignores count. The effect type should select its own parameter type so the caller gets an error.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: effect name and parameter union are uncorrelated
- confidence: sure

## A range ending at 1 drops the closing point of the perimeter
- where: packages/ui/src/components/Badge/effects/rangeMask.ts:16 (rangeMask)
- scenario: Apply an effect with `range: [0.75, 1]` and sample at the outline seam → the sample wraps to 0 and is excluded. The equivalent interval written as `[0.75, 0]` includes that same point. Both endpoints denote the closing point on the closed outline and should give the same mask there.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wrapped samples compared to an unnormalized endpoint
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

<!-- done: 6 findings, files read: 12 -->
