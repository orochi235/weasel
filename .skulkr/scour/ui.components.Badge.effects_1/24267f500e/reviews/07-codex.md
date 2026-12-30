## Bevel2 describes the light origin as the CSS gradient angle
- where: packages/ui/src/components/Badge/effects/Bevel2.tsx:11 (BadgeBevel2EffectParams.lightFrom)
- scenario: A caller reuses 90° from a CSS gradient whose light stop is at 0% and dark stop at 100%. The gradient lights the left edge, since the CSS angle points from the start toward the end. Bevel2 lights the right edge because the angle points toward the source. The documented correspondence needs a 180° conversion for that stop order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: gradient direction conflated with source direction
- confidence: sure

## Perforations overlap across narrow necks
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:73 (holeCount)
- scenario: Take a 120 × 64 px polygon badge with opposed rectangular notches from x=40 to x=80, each 30 px deep. With holeRadius=4 and holeSpacing=12, the 488 px perimeter takes 40 holes with a 12.2 px step. All adjacent pairs clear 8 px, even at right-angle corners. At a crawl phase that places a hole at the midpoint of one notch's inner edge, another lands half a perimeter away at the midpoint of the other inner edge. They are only 4 px apart and punch through the neck together, despite the spacing rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clearance checks consecutive holes only
- confidence: sure

## Aqua loses its endpoint tints when the equator band reaches the badge edge
- where: packages/ui/src/components/Badge/effects/Aqua.tsx:76 (Aqua.Component)
- scenario: The badge lab allows equator=15 and equatorSpread=40 together. On a rectangular outline, the low equator stop clamps to 0%, coinciding with the topAlpha stop. SVG uses the later stop at that offset, so the top starts at upperAlpha and moving topAlpha has no visible effect. At equator=85 and equatorSpread=40, the lower shoulder and base tint both land at 100%, leaving no span in which the base tint affects the body.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clamped shoulders share gradient endpoints
- confidence: sure

## Metal loses its dark endpoints at supported equator settings
- where: packages/ui/src/components/Badge/effects/Metal.tsx:67 (Metal.Component)
- scenario: Set the badge lab's metal equator to 15 and spread to 30. The upper bright stop sits at 0% and overrides the top dark stop throughout the rectangular body, so changing topDarkness has no visible effect. At equator=85 and spread=30, the lower bright and base dark stops both sit at 100%, so there is no fade into baseDarkness.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clamped shoulders share gradient endpoints
- confidence: sure

## Bevel2 can change a face's shade after one full rotation
- where: packages/ui/src/components/Badge/effects/Bevel2.tsx:45 (Bevel2.Component)
- scenario: Compare the badge lab's 0° and 360° light settings on a rectangle. At 0° both vertical faces have zero dot product and take the medium-dark class. At 360°, the sine is slightly negative. The left normal then has a slightly positive dot product, putting it below the midpoint bucket boundary and changing that face to medium-light. Both settings name the same direction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unnormalized angle at a shade threshold
- confidence: sure

## Puffs can disappear when outline samples land between the peaks
- where: packages/ui/src/components/Badge/effects/Puffs.tsx:38 (Puffs.breaksAt)
- scenario: On a full-width 1770 × 30 px rectangular badge with bumpWidth=6 and no crawl, the 3600 px perimeter fits 600 puffs. The composed outline's 600 uniform stations land 6 px apart at the valleys. Puffs adds only those valleys as breaks, plus the outline walk's tiny samples just past them. The result is essentially flat even at the default 10 px puffiness.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sampling forces valleys but skips peaks
- confidence: sure

## Rivets draw multiple layers for coincident corner placements
- where: packages/ui/src/components/Badge/effects/Rivets.tsx:60 (Rivets.Component)
- scenario: Use inset=15 on a 60 × 30 px square-cornered badge. The top and bottom diagonals on each side produce the same center. Each coincident rivet is painted twice with translucent classes, so the two visible rivets become darker and brighter than single rivets at nearby inset settings.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coincident rivet positions are rendered independently
- confidence: sure

## Ranged bumps start deforming the badge before the range begins
- where: packages/ui/src/components/Badge/effects/Bites.tsx:30 (Bites.offsetAt)
- scenario: On a 600 px perimeter, set the range start to 0.1015 (60.9 px into a straight side), and crawl until a bite peaks there. The sample at 60 px remains on the base outline. The sample at 60.9 px already has the full inward offset because the range includes its start. The SVG joins these with a slanted segment that begins the bite 0.9 px early. Scallops and Puffs have the same issue with outward offsets. The hard range boundary needs samples on both sides of the jump.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/rangeMask.ts
- size: function
- cause: range start samples only the displaced side
- confidence: sure

## Files read

packages/ui/src/components/Badge/effects/Aqua.tsx
packages/ui/src/components/Badge/effects/Bevel.tsx
packages/ui/src/components/Badge/effects/Bevel2.tsx
packages/ui/src/components/Badge/effects/Bites.tsx
packages/ui/src/components/Badge/effects/Metal.tsx
packages/ui/src/components/Badge/effects/Outline.tsx
packages/ui/src/components/Badge/effects/Perforations.tsx
packages/ui/src/components/Badge/effects/Puffs.tsx
packages/ui/src/components/Badge/effects/Rivets.tsx
packages/ui/src/components/Badge/effects/Scallops.tsx

<!-- done: 8 findings, files read: 10 -->
