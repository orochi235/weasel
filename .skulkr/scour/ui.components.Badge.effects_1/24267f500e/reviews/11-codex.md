## Bevel2 shades a side differently at 0° and 360°
- where: packages/ui/src/components/Badge/effects/Bevel2.tsx:34 (lightDirFor)
- scenario: On a rectangular badge, move ui-lab's Bevel2 light angle from 0° to 360°. Both angles point straight up. At 0° the left normal has a zero dot product and takes the medium-dark bucket. At 360° the small negative sine gives that normal a positive dot product and moves it into the medium-light bucket.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Bevel2.tsx
- size: line
- cause: unnormalized compass angle at a shade boundary
- confidence: sure

## Perforations can merge across a narrow ribbon neck
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:75 (holeCount)
- scenario: Use a 36 × 40 CSS px ribbon with both ends inward and a 13 px taper, and set holeRadius to 8 and holeSpacing to 28. The reentrant tips are 10 px apart across the badge and half a perimeter apart along it. The corner checks reduce the count to four. As the pattern crawls, one phase puts a hole at each tip, merging the two 16 px diameter holes into a cut through the neck. The clearance check only compares positions one step apart and misses this pair two steps apart.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/effects/Perforations.tsx
- size: function
- cause: clearance checked only between consecutive holes
- confidence: likely

## Rivets measure the inset from a rounded-off sampling of a square corner
- where: packages/ui/src/components/Badge/effects/Rivets.tsx:26 (cornerEntry)
- scenario: On a 200 × 30 CSS px square-cornered badge with inset 7, the top-right rivet should be centered at (193, 7). The 240-point walk skips the corner at arc length 200 and connects (199.333, 0) directly to (200, 1.25). It finds entry about 0.435 px down the diagonal and places the rivet at about (192.565, 7.435). The top-left corner is sampled exactly and takes the requested inset. The error changes as the badge width changes.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Rivets.tsx
- size: line
- cause: perimeter walk skips declared corner breaks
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

<!-- done: 3 findings, files read: 10 -->
