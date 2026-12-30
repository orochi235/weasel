## Puffs can disappear between the outline's sampling stations
- where: packages/ui/src/components/Badge/effects/Puffs.tsx:39 (Puffs.breaksAt)
- scenario: On a square-cornered 1770 × 30 px badge with `bumpWidth: 6` and phase 0, the 3600 px perimeter gives 600 puffs. The 600 regular outline stations and the explicitly supplied breaks both land at the joins, where the displacement is zero. The extra stations immediately after breaks see almost zero too. The outline misses the peaks halfway between joins, even with the default 10 px puffiness.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/effects/Puffs.tsx
- size: line
- cause: puff peaks are missing from outline stations
- confidence: sure

## Perforations reduce hole density for corners excluded by the range
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:99 (Perforations.Component)
- scenario: On a square-cornered 60 × 30 px badge with `holeRadius: 5`, `holeSpacing: 10`, and `range: [0.05, 0.28]`, only centers on the straight top edge can be drawn. A 10 px pitch keeps every visible pair a diameter apart at every phase. The count still drops from 18 to 12 because the validator checks pairs around all four hidden corners, yielding 15 px pitch in the selected range.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Perforations.tsx
- size: function
- cause: clearance check ignores the visibility range
- confidence: sure

## Rivet inset is measured from chords that cut across outline corners
- where: packages/ui/src/components/Badge/effects/Rivets.tsx:26 (cornerEntry)
- scenario: On a square-cornered 200 × 30 px badge, the top-right diagonal enters the body at (200, 0). The 240-point grid samples (199.333, 0) and (200, 1.25) on either side and intersects their chord about 0.435 px in along each axis. The top-right rivet is placed that much farther in than the declared inset, while a corner on the grid gets the exact inset. The sampler already supplies the actual corner as a break.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Rivets.tsx
- size: function
- cause: corner-entry walk skips sampler breaks
- confidence: sure

## Rightward Bevel2 lighting gives different shades to equally lit faces
- where: packages/ui/src/components/Badge/effects/Bevel2.tsx:46 (Bevel2.Component)
- scenario: On a rectangle with `lightFrom: 90`, the top and bottom normals are both perpendicular to the light and should share a shade. The cosine of the computed right angle leaves a tiny vertical component. The top face's normalized shade falls just below 0.5 and gets medium-light. The bottom's rounds to 0.5 and gets medium-dark. The same perpendicular faces under `lightFrom: 0` both get medium-dark.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Bevel2.tsx
- size: line
- cause: shade boundary at zero dot product is sensitive to angle rounding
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

<!-- done: 4 findings, files read: 10 -->
