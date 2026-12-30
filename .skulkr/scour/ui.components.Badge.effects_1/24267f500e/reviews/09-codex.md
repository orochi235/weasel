## Bevel2 shades the same light direction differently at 0° and 360°
- where: packages/ui/src/components/Badge/effects/Bevel2.tsx:46 (Bevel2.Component)
- scenario: In ui-lab, select a square badge with Bevel2 and move the light from 0° to 360°. The two slider endpoints both point straight up, but the left edge changes from medium dark to medium light. At 0° the left normal's dot product is exactly zero, while at 360° the residual negative sine makes the dot product positive and puts the edge on the other side of the shade threshold. One full turn should preserve the shading.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/effects/Bevel2.tsx
- size: line
- cause: periodic angle applied before normalization at a shade threshold
- confidence: sure

## Perforations can merge holes across a narrow neck
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:73 (holeCount)
- scenario: In a 100 by 40 CSS px box, use a polygon shaped like a rectangle with matching 40 px wide and 17 px deep notches cut from the middle of its top and bottom, leaving a 6 px neck. With radius 5 and spacing 17, the 348 px walk fits 20 holes. Consecutive centers are 17.4 px apart along the path and clear each other, so the count passes. At phase `67 / 17.4 - 0.5` there is a hole centered at each neck midpoint, (50, 17) and (50, 23), because the two midpoints are half a perimeter apart. The two holes overlap through the neck. The straight-line clearance should keep these holes separate too.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/effects/Perforations.tsx
- size: function
- cause: clearance tests only consecutive holes on the walk
- confidence: sure

## Aqua and Metal lose the top gloss highlight on inset silhouettes
- where: packages/ui/src/components/Badge/effects/Aqua.tsx:91 (Aqua.Component), packages/ui/src/components/Badge/effects/Metal.tsx:95 (Metal.Component)
- scenario: Give a polygon badge a flat top at viewBox y=30 and set glossExtent to 50. The gloss starts its fade at y=0 because outlineRegion includes the entire viewBox even when the outline starts inside it. Aqua has already faded to glossMidAlpha at the first painted row and Metal has already lost 60% of its top gloss alpha. The first painted row should get the top gloss stop, with the fade still ending at y=50.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Aqua.tsx, packages/ui/src/components/Badge/effects/Metal.tsx
- size: function
- cause: viewport-inclusive bounds used for the gloss origin
- confidence: sure

## A grazing corner diagonal can hide a rivet even when the ray enters the body farther in
- where: packages/ui/src/components/Badge/effects/Rivets.tsx:39 (cornerEntry)
- scenario: In a 100 px square box, use a polygon with clockwise vertices (10,10), (30,0), (100,0), (100,100), (0,100), (0,30), (40,30), (34,17). The top-left diagonal touches the tip at (10,10) while staying outside, then crosses into the body near (30,30). The tip is the sampler's first station, so the intersection loop accepts it as the entry and places the default rivet at (17,17), where it is fully clipped. The rivet should be inset from the crossing into the body.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/effects/Rivets.tsx
- size: function
- cause: a tangential hit at a vertex is treated as a crossing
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
