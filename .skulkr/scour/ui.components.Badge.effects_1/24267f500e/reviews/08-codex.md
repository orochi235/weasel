## Bevel2 shades the same face differently at 0° and 360°
- where: packages/ui/src/components/Badge/effects/Bevel2.tsx:46 (Bevel2.Component)
- scenario: On a solid square-cornered badge, set the ui-lab light angle to 0° and then 360°. The left face has a dot product of zero at 0° and a tiny positive dot product at 360°, putting it into the medium-dark and medium-light buckets respectively. One full turn should give identical lighting.
- evidence: read
- severity: low
- size: line
- cause: shade threshold applied to an unnormalized compass angle
- confidence: sure

## Puffs can disappear when the sampling grid lands on every valley
- where: packages/ui/src/components/Badge/effects/Puffs.tsx:41 (Puffs.breaksAt)
- scenario: On a 1770 × 30 px square-cornered badge, set bumpWidth to 6 and leave crawl off. The 3600 px perimeter gets 600 puffs, but the 600 uniform stations and the explicit breaks both land at the valleys. The extra just-after-break samples have practically zero displacement too. Along the straight sides the path omits the intended 10 px bulges because no puff peaks are sampled.
- evidence: read
- severity: low
- size: line
- cause: explicit stations omit puff centers
- confidence: sure

## Perforations merge across a narrow waist
- where: packages/ui/src/components/Badge/effects/Perforations.tsx:75 (holeCount)
- scenario: Use a 100 × 40 px polygon badge with these clockwise vertices in CSS px, scaled to viewBox coordinates for baseParams.vertices. From the top left they are (0,0), (20,0), (30,18), (70,18), (80,0), (100,0), (100,40), (80,40), (70,22), (30,22), (20,40), (0,40). With holeRadius 3 and holeSpacing 10, the 32 evenly spaced holes pass the adjacent-pair test because they span at most one corner of at most 90° turn and stay at least 7 px apart. When crawl aligns one hole with the middle of the waist's top edge, another sits directly across it, 4 px away. Those two cuts merge even though the spacing contract allows the count to fall to keep holes distinct.
- evidence: read
- severity: medium
- size: function
- cause: clearance checks only neighbors in perimeter order
- confidence: sure

## Metal lets the backdrop show through a translucent accent
- where: packages/ui/src/components/Badge/effects/Metal.tsx:72 (Metal.Component)
- scenario: Use variant="outline" and a brass accent made with cssColorLiteral('#c8a65780'). The documented opaque treatment shows the backdrop through the badge interior. The color-mix stops retain part of the accent's transparency, and outline badges have no flat fill behind the metal gradient.
- evidence: read
- severity: low
- size: design
- cause: opaque treatment accepts and mixes alpha-bearing colors
- confidence: sure

## A tangent vertex steals the rivet from the true diagonal entry
- where: packages/ui/src/components/Badge/effects/Rivets.tsx:43 (cornerEntry)
- scenario: On a 100 × 100 px solid polygon badge with clockwise vertices [[15,15],[10,5],[90,5],[90,90],[50,90],[50,30],[30,10]], the top-left diagonal touches [15,15] and first enters the body at [50,50]. The half-open segment test treats the sampled tangent vertex as the entry, so the default inset puts the rivet at [22,22], where the clip hides it. The rivet belongs at [57,57], inside the first crossing.
- evidence: read
- severity: low
- size: function
- cause: tangencies counted as boundary crossings
- confidence: sure

## Small scallops render as triangles when the sampling grid misses their shoulders
- where: packages/ui/src/components/Badge/effects/Scallops.tsx:44 (Scallops.breaksAt)
- scenario: On a 580 × 20 px square-cornered badge with scallopRadius 1, scallopSpacing 10 and crawl off, each scallop on a straight side has its endpoints and peak sampled but essentially no samples between them. The 2 px uniform grid goes through the peaks, and the path joins the endpoints and peaks with straight lines. The rounded scallop profile therefore appears as sharp little teeth.
- evidence: read
- severity: low
- size: function
- cause: semicircle sampling relies on global station spacing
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
