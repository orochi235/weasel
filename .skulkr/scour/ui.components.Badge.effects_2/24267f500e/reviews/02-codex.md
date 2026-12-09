## Sheen exceeds its configured peak opacity and remains visible at zero intensity
- where: packages/ui/src/components/Badge/effects/Sheen.tsx:41 (Sheen.Component)
- scenario: Set `intensity: 0` on a solid badge → the black and white stops at 45% and 58% still render at 4% opacity, although the documented peak is zero. Any intensity below 0.04 also has intermediate stops above the configured peak.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed intermediate stop opacity
- confidence: sure

## Sunbeam width jitter changes the configured gap between beams
- where: packages/ui/src/components/Badge/effects/Sunbeams.tsx:103 (Sunbeams.Component)
- scenario: Set `count: 2, width: 18, gap: 2, angle: 0, irregularity: 1` → at the pattern centerline, the first beam is about 23.2 px wide and the second starts 20 px after it starts, so they overlap by about 3.2 px instead of leaving the configured 2 px gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cursor advance uses nominal width
- confidence: sure

## Irregular bumps change size abruptly when crawl wraps
- where: packages/ui/src/components/Badge/effects/bumps.ts:22 (nearestBump)
- scenario: Render a badge with `crawl: true` and spikes with `irregularity: 1`. Just before phase 1, the spike approaching one step from the perimeter origin uses wobble index 0. Just after phase resets to 0, the spike at that same location uses index 1. The height jumps as the phase wraps instead of following the moving spike. The other effects using the same bump index to vary size have the same discontinuity.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useCrawlPhase.ts
- size: design
- cause: pattern phase wraps before bump identities complete a lap
- confidence: sure

## Narrow spikes vanish between outline samples during crawl
- where: packages/ui/src/components/Badge/effects/Spikes.tsx:53 (Spikes.offsetAt)
- scenario: On a flat powerline badge with a 100 × 20 px body, set `count: 60, baseWidth: 0.3` and enable crawl. The 240 px perimeter is sampled every 0.4 px by `composeOutline`. At phase 0.05 the spike centers lie 0.2 px from the closest sample, past the 0.15 px half-width, so every spike disappears. At phase 0 the same spikes hit the samples and draw.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/composeOutline.ts
- size: design
- cause: fixed outline sampling does not resolve spike footprints
- confidence: sure

## Bevel bands paint over one another at square corners
- where: packages/ui/src/components/Badge/effects/bevelBands.ts:34 (bevelBands)
- scenario: Apply the default 6 px bevel to a flat powerline base measuring 100 × 20 px. The sampled top-right corner produces separate top and right inset strips whose fill regions both include points near (97, 4) in CSS coordinates. Their two shades composite over one another there although the bands promise to meet without painting the same stretch twice.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independently offset normals do not form a joined inset corner
- confidence: sure

## The glass bezel stops short of upward-facing polygon corners
- where: packages/ui/src/components/Badge/effects/glassStrokes.tsx:25 (upwardRunPaths)
- scenario: Apply the default 1 px aqua bezel to a flat powerline base measuring 497 × 43 px. Perimeter samples are 4.5 px apart, and the last upward-facing sample is at x=495 on the top edge. The path and its 0.5 px round cap leave the final 1.5 px of that edge without a bezel, even though the entire edge faces up.
- evidence: read
- severity: low
- fix:
- size: function
- cause: run endpoints stop at the last matching sample
- confidence: sure

## The default effect spec accepts another effect's parameters
- where: packages/ui/src/components/Badge/effects/index.ts:66 (BadgeEffectSpec)
- scenario: Pass `effects={[{ type: 'sheen', params: { lightFrom: 90 } }]}` to a solid composed badge. TypeScript accepts the number through the bevel2 member of the params union, then Sheen throws a RangeError because its light direction must be a named corner. The prop type should reject this combination before rendering.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: effect name and parameter union are independent
- confidence: sure

## A zero-length wrapping range paints at the closing point
- where: packages/ui/src/components/Badge/effects/rangeMask.ts:18 (rangeMask)
- scenario: Give spikes `range: [1, 0]` at the default crawl phase. Both endpoints name the same closing point, but the mask returns 1 at arc length zero and 0 everywhere else. The first outline sample can stick out as a spike, whereas the equivalent zero-length ranges `[0, 0]` and `[1, 1]` suppress all samples.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty-range check misses equivalent closing endpoints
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

<!-- done: 8 findings, files read: 12 -->
