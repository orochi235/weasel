## Metal retains bezel and rim highlights at zero specularity
- where: packages/ui/src/components/Badge/effects/Metal.tsx:82 (Metal.Component)
- scenario: Setting specularity to 0 with the default alpha baselines removes the gloss but leaves bezel opacity at 0.34 and rim opacity at 0.21. The parameter promises to multiply all of these highlights by specularity.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Metal.tsx
- size: line
- cause: nonzero floors in the alpha multipliers
- confidence: sure

## Scallops draw a sinusoidal profile in place of a semicircle
- where: packages/ui/src/components/Badge/effects/Scallops.tsx:32 (Scallops.offsetAt)
- scenario: On a straight edge with the default 4 px radius and enough spacing, a sample 2 px from the bump center moves outward by about 2.83 px. The semicircular profile described by the code requires about 3.46 px there.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Scallops.tsx
- size: line
- cause: sine of normalized arc distance used as circle height
- confidence: sure

## Metal's documented brass accent fails type checking
- where: packages/ui/src/components/Badge/effects/Metal.tsx:18 (BadgeMetalEffectParams)
- scenario: Copying the suggested accent value '#c8a657' into a metal effect's params fails to typecheck because ColorSource accepts a ColorLiteral, ColorRef, or ColorFn. The in-file default already demonstrates the needed cssColorLiteral conversion.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Metal.tsx
- size: line
- cause: example uses a raw CSS string
- confidence: sure

## Bevel2's lighting comment reverses the direction of the brightest normal
- where: packages/ui/src/components/Badge/effects/Bevel2.tsx:44 (Bevel2.Component)
- scenario: With lightFrom set to 0, the comment predicts that the normal opposite the upward light direction is brightest. The top edge gets the brightest class and the bottom gets the darkest, consistent with the public compass-angle documentation.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Bevel2.tsx
- size: line
- cause: incorrect sign in the implementation comment
- confidence: sure

## Perforations merge across corners even when their perimeter pitch equals their diameter
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:31 (Perforations.Component)
- scenario: On a 60 by 30 CSS px rectangular outline with holeRadius 3, holeSpacing 6, and phase 0, two consecutive centers straddle each corner at distances of 3 px along the adjacent edges. Their actual separation is about 4.24 px, so the 6 px holes merge at each corner despite the diameter-based minimum pitch.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Perforations.tsx
- size: function
- cause: perimeter distance used as a proxy for planar center distance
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
<!-- done: 5 findings, files read: 10 -->
