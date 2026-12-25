## Weighting an interior spline anchor introduces a tangent discontinuity
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:149 (compileSpline)
- scenario: Build the default interpolating spline with w2: 0. The two spans still meet at anchor 2, but their first derivatives generally differ because multiplying its second derivative breaks the interior continuity equation. The weighted anchor makes a kink where the documented control changes the local bend of a smooth spline.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: second derivatives scaled after solving the continuity equations
- confidence: sure

## Arbitrary sample counts break the spline base's rotational symmetry
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:218 (splineVertices)
- scenario: Set samples: 49 on either spline base. The path has a vertex at zero degrees and none at 90 degrees. Even with constant radii its regular 49-gon cannot have the stated fourfold rotational symmetry, and with the default radii paired lobes are sampled differently.
- evidence: read
- severity: low
- fix:
- size: function
- cause: full-circle sample grid ignores the symmetry period
- confidence: sure

## Quadrant B-spline radius does not repeat outside its first period
- where: packages/ui/src/components/Badge/bases/OctantBSpline.tsx:145 (octantBSplineRadius)
- scenario: Use the exported geometry helper with the default quadrant anchors from extractAnchorPairs. Querying r(1.25) returns the radius at the far end of the extended search interval because bisection saturates, whereas the documented period of 1 requires r(0.25).
- evidence: read
- severity: low
- fix:
- size: line
- cause: parameter passed to inversion without periodic reduction
- confidence: sure

## Polygon sampler can disagree with its own rendered path after a vertex edit
- where: packages/ui/src/components/Badge/bases/polygonSampler.ts:33 (polygonSampler)
- scenario: Build a polygon from a mutable list of square vertices, then move the top-right vertex in that list. The existing sampler's SVG path and arc lengths are still the original square, but perimeterAt now interpolates the edited edge. A retained sampler therefore places effects along an edge different from its body.
- evidence: read
- severity: low
- fix:
- size: line
- cause: live vertex references paired with cached path and lengths
- confidence: sure

## Powerline understates the inward reach of a tall puzzle cap
- where: packages/ui/src/components/Badge/bases/Powerline.tsx:65 (insets)
- scenario: Build a 40 px-high Powerline badge with rightEdge: 'puzzle' and depth: -24, which puts a socket in the right edge. The path reaches 24 px into the body, but the 20 px reference-height sample reaches only 14 px. The negative base padding leaves the computed right inset at that 14 px floor, so content spanning the socket's vertical range can overlap the cut by 10 px.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useInsets.ts
- size: design
- cause: fixed-height estimate used for a measured-height clearance requirement
- confidence: sure

## Maximum opposite puzzle sockets can touch and split the badge
- where: packages/ui/src/components/Badge/bases/Puzzle.tsx:45 (maxTabSize)
- scenario: Set tabSize: 40 on the default puzzle with opposite left and right sockets. The clamp gives 50 / 1.62, so both sockets reach the center at their apex. The default even arc sample count includes both apices, leaving the upper and lower parts with no usable connection across the middle despite the stated non-meeting limit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inclusive clamp at the contact radius
- confidence: sure

## Quatrefoil sample counts can make matching lobes unequal
- where: packages/ui/src/components/Badge/bases/Quatrefoil.tsx:121 (quatrefoilVertices)
- scenario: Set samples: 25 with default radii and rotation. The right cardinal tip is sampled at its exact peak while the opposite cardinal lies between two vertices. Its polygonal tip is cut short even though the outline is specified as repeated reflections of one octant.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sample grid does not repeat within each symmetry sector
- confidence: sure

## Ribbon padding can leave content inside the end cut
- where: packages/ui/src/components/Badge/bases/Ribbon.tsx:50 (sideInsetCss)
- scenario: At the default 8 px taper the inward left notch reaches 8 px into the badge at mid-height, but its declared left inset is 6 px. The right inset is also 6 px while the outward right end narrows by 8 px at the top and bottom. A rectangular child filling the content box can extend 2 px beyond the silhouette.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fractional taper used as clearance for rectangular content
- confidence: sure

## The content fitter discards feasible rectangles inside narrow outlines
- where: packages/ui/src/components/Badge/bases/inscribedRect.ts:62 (fitAxis)
- scenario: Set all five active octant-spline radii to 2 and place a 12 px square icon inside the badge. The base is a small circle in viewBox coordinates. Its outline lies inside the rectangle made by the default padding, so fitting runs. Every centered rectangle inside the circle has width at most 4 viewBox units, which the 95% cutoff rejects even though sufficiently large finite padding would fit the icon. The fitter falls back to the original padding with the icon still crossing the outline.
- evidence: read
- severity: low
- fix:
- size: line
- cause: arbitrary feasibility cutoff below full axis consumption
- confidence: sure

## Nearby distinct anchors can drive a nonnegative radial profile through the center
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:176 (evalCompiled)
- scenario: Use count: 3 and s1: 0.01 with the default radii 48, 30, and 32. The short falling span imposes a steep negative slope on the much longer span between the positive radii 30 and 32. The cubic dips below zero in that span, sending samples to the opposite side of the badge and folding the filled outline across the center.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unconstrained cubic interpolation of nonnegative polar radii
- confidence: sure

## Rounded end padding can place rectangular content outside the pill
- where: packages/ui/src/components/Badge/bases/RoundedRect.tsx:228 (RoundedRect)
- scenario: Use erosion: 1 with a 64×24 px rectangular child filling the content box. The base reserves 4 px on either side and no vertical padding. The pill's 12 px corners leave the straight top starting 12 px from the left side, so the child's top-left corner at x=4 is outside the fill.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed padding ignores the corner radius
- confidence: sure

## A large chamfer clips the corners of full-height content
- where: packages/ui/src/components/Badge/bases/ChamferedRect.tsx:35 (ChamferedRect)
- scenario: Use chamfer: 12 with a 64×24 px rectangular child. The fixed 4 px side padding places the child's top-left corner at x=4, while the chamfer makes the top edge start at x=12. The content extends outside the badge silhouette.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: padding independent of the chamfer
- confidence: sure

## Polygon badges keep square padding for shapes that cut into content
- where: packages/ui/src/components/Badge/bases/Polygon.tsx:20 (Polygon)
- scenario: Pass clockwise triangle vertices [[50,0],[100,100],[0,100]] and a rectangular child. The default top padding is zero, so the child's top edge spans the badge near the triangle's apex and most of that edge lies outside the fill.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed rectangular padding for caller-defined outlines
- confidence: sure

## Files read

packages/ui/src/components/Badge/bases/ChamferedRect.tsx
packages/ui/src/components/Badge/bases/OctantBSpline.tsx
packages/ui/src/components/Badge/bases/OctantSpline.tsx
packages/ui/src/components/Badge/bases/Polygon.tsx
packages/ui/src/components/Badge/bases/Powerline.tsx
packages/ui/src/components/Badge/bases/Puzzle.tsx
packages/ui/src/components/Badge/bases/Quatrefoil.tsx
packages/ui/src/components/Badge/bases/Ribbon.tsx
packages/ui/src/components/Badge/bases/RoundedRect.tsx
packages/ui/src/components/Badge/bases/edgeProfiles.ts
packages/ui/src/components/Badge/bases/index.ts
packages/ui/src/components/Badge/bases/inscribedRect.ts
packages/ui/src/components/Badge/bases/polygonSampler.ts
packages/ui/src/components/Badge/bases/types.ts

<!-- done: 13 findings, files read: 14 -->
