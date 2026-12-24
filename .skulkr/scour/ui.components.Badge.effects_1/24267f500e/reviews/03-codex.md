## Metal leaves bezel and rim highlights at the matte endpoint
- where: packages/ui/src/components/Badge/effects/Metal.tsx:82 (Metal.Component)
- scenario: A badge with specularity set to 0 drops the gloss and white equator mix, but still paints the default bezel at alpha 0.34 and rim at alpha 0.21. The parameter documents that specularity multiplies both alphas, so both should reach zero.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: nonzero minimum highlight multipliers
- confidence: sure

## Perforations force a second hole even when one spans the requested pitch
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:32 (Perforations.Component)
- scenario: On a 32 px circular badge, request 80 px hole spacing with the default 3 px radius. The roughly 101 px perimeter accommodates one hole at that pitch, but the minimum count produces two holes about 50 px apart. Increasing the spacing cannot get the documented spacing or reduce the count to one.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unconditional two-hole minimum
- confidence: sure

## Perforations measure spacing on the original perimeter after bloat
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:27 (Perforations.Component)
- scenario: On a 32 px circular base, add 8 px of bloat and request hole spacing of 12 px. The grown circle has about 151 px of perimeter, but composeOutline retains the original approximately 101 px arc-length parameterization. The effect puts eight holes about 19 px apart on the visible outline instead of twelve holes about 13 px apart.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/composeOutline.ts
- size: design
- cause: pre-warp arc length used as visible arc length
- confidence: sure

## Perforations can merge even with the diameter-based pitch floor
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:31 (Perforations.Component)
- scenario: A 32 px circular badge with a hole radius of 8.3 px and default spacing gets six holes. Their centers are about 16.76 px apart along the perimeter but only 16 px apart in CSS space, so adjacent 16.6 px holes overlap and cut a continuous band. The diameter floor is meant to keep the holes separate.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: arc distance substituted for center distance
- confidence: sure

## Deep bites can pass through the center of small circular badges
- where: packages/ui/src/components/Badge/effects/Bites.tsx:28 (Bites.offsetAt)
- scenario: On a 20 px circular base, set biteRadius to 12 and leave the other params at their defaults. Two dents are placed opposite one another. At either center the radial displacement is 12 px into a circle whose center is 10 px away. Both tips land on the far side of the center, causing the displaced perimeter to cross itself. An inward bite should stop before opposite dents meet.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/bases/types.ts
- size: design
- cause: perimeter pitch bounds width and depth alike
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
