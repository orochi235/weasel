## Scallops draw sine lobes where their radius describes a half-circle
- where: packages/ui/src/components/Badge/effects/Scallops.tsx:30 (Scallops.offsetAt)
- scenario: Apply a 5 px scallop to a straight edge with 12 px spacing and zero irregularity. At 2.5 px from the center the edge moves about 3.54 px outward, while a semicircle of radius 5 moves about 4.33 px there. It also leaves the straight edge at a finite slope instead of the semicircle's vertical tangent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sinusoidal displacement used for circular profile
- confidence: sure

## Perforation spacing uses unwarped arc length after the outline changes
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:27 (Perforations.Component)
- scenario: Combine perforations with negative bloat on a round base. On a 40 px circle with bloat -4, holes spaced about 11 px apart on the original perimeter end up about 9 px apart on the visible 32 px circle. The sampler passed by BadgeDeco moves points onto the smaller circle while composeOutline retains the original totalCss and arc-length parameter, so the stated spacing in CSS pixels is measured on the wrong edge.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/composeOutline.ts
- size: design
- cause: inherited base arc-length parameterization
- confidence: sure

## Perforation holes merge across sharp corners at the diameter spacing
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:31 (Perforations.Component)
- scenario: Use a 24 px square rounded-rect with radius 0, phase 0, and perforations with holeRadius 3 and holeSpacing 6. The centers immediately before and after a corner are each 3 px from it. Their straight-line separation is about 4.24 px, so the 6 px holes overlap and the corner gets a single merged notch. The pitch floor only separates centers by a diameter along the perimeter, even though the geometry test describes a minimum center separation of twice the radius.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arc-length pitch used as a straight-line separation bound
- confidence: sure

## Metal keeps bezel and rim highlights at zero specularity
- where: packages/ui/src/components/Badge/effects/Metal.tsx:82 (Metal.Component)
- scenario: Set the UI lab's Metal specularity control to 0. The gloss disappears, but the default white bezel still draws at opacity 0.34 and the dark rim at 0.21. The parameter documentation says specularity multiplies both alphas, which gives zero for both at the matte endpoint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nonzero offsets in the specularity multipliers
- confidence: sure

## Metal changes shoulder brightness without moving the highlight stops
- where: packages/ui/src/components/Badge/effects/Metal.tsx:67 (Metal.Component)
- scenario: Raise specularity from 0.4 to 1 in the UI lab while leaving equator at 50 and spread at 8. The surrounding bright stops stay at 42% and 58% instead of moving toward the 50% peak as the implementation describes. The stops change color only.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed stop offsets across the specularity range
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
