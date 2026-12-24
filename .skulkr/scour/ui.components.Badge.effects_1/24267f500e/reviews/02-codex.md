## Metal retains bezel and rim highlights at zero specularity
- where: packages/ui/src/components/Badge/effects/Metal.tsx:85 (Metal.Component)
- scenario: Set specularity to 0 for a matte badge. Gloss disappears, but 40% of the configured bezel opacity and 60% of the rim opacity remain, despite the documented multiplication of each baseline by specularity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nonzero opacity intercepts
- confidence: sure

## Perforations puts holes closer than requested when fewer than two fit
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:32 (Perforations.Component)
- scenario: A compact badge with a 100 px perimeter and holeSpacing set to 80 px still gets two holes spaced 50 px apart. The minimum count defeats the requested minimum center spacing even though a single hole would satisfy it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: forced minimum repeat count
- confidence: sure

## Perforations can merge adjacent holes around tight corners
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:31 (Perforations.Component)
- scenario: On a 60 by 30 px rectangular outline, set holeRadius to 5 and holeSpacing to 10. At phase zero the centers on either side of a corner are 5 px from it on perpendicular sides, about 7.1 px apart. The 10 px diameter holes overlap, despite the documented guarantee that neighbors never merge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arc spacing used as planar clearance
- confidence: sure

## Aqua and Metal gloss leave a flat highlight above the original box
- where: packages/ui/src/components/Badge/effects/Aqua.tsx:91 (Aqua.Component)
- scenario: Give a composed badge positive bloat so its top moves to viewBox y=-20. With glossExtent 50, the gloss rectangle starts at -20 but the gradient begins at 0, so SVG pads the first stop across the expanded top and the fade only starts at the old edge. The gloss should fade from the expanded outline's top to y=50.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Metal.tsx
- size: line
- cause: gradient origin fixed to the original box
- confidence: sure

## Bites can make a square corner self-intersect
- where: packages/ui/src/components/Badge/effects/Bites.tsx:33 (Bites.offsetAt)
- scenario: Use a square-cornered rectangular base with a default 3 px bite centered at the top-left corner. At distance d along each incident side, the displaced edges run through (d, 3-d) and (3-d, d) until the bite ends. They cross at (1.5, 1.5) and their ends near the original corner are joined by the composed path, producing a loop instead of one inward dent.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/composeOutline.ts
- size: design
- cause: independent inward offsets across a discontinuous corner normal
- confidence: sure

## Bevel2 skips the inner miter where adjacent faces share a shade
- where: packages/ui/src/components/Badge/effects/Bevel2.tsx:47 (Bevel2.Component)
- scenario: On a square-cornered rectangle with lightFrom 135 and the default 6 px bevel, the right and bottom faces share the brightest class. The band builder only miters between shade runs. At their shared corner it joins the right face's inner edge near (width-6, height) to the bottom face's inner edge near (width, height-6), crossing those inner edges instead of joining them at (width-6, height-6).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/effects/bevelBands.ts
- size: function
- cause: geometric corner joins tied to changes in shade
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

<!-- done: 6 findings, files read: 10 -->
