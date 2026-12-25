## Interpolating spline can turn positive control radii into a self-crossing badge
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:227 (splineVertices)
- scenario: Set count to 3, s1 to 0.01, and the three radii to 48, 30, and 46. The short first span needs a steep drop and the much longer second span carries that slope forward. Its midpoint radius is negative, sending vertices to the opposite side of the center. The radius crosses zero on each reflection, so the path crosses itself instead of drawing a radial outline.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/bases/OctantSpline.tsx
- size: function
- cause: unrestricted cubic overshoot
- confidence: sure

## Anchor weights introduce kinks into the interpolating spline
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:149 (compileSpline)
- scenario: Use three anchors at s = 0, 0.25, 1 with radii 48, 30, 46 and set w1 to 0. The interior second derivative becomes zero and the two end terms are recomputed for flat ends. The resulting slopes on either side of s = 0.25 are -108 and 32. Easing the anchor makes a sharp corner instead of changing the bend of a smooth curve.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/bases/OctantSpline.tsx
- size: design
- cause: scaling second derivatives breaks the interior slope equations
- confidence: sure

## Quatrefoil valley smoothing leaves a sharp corner
- where: packages/ui/src/components/Badge/bases/Quatrefoil.tsx:109 (quatrefoilRadius)
- scenario: With all defaults, the radius at s = 0.5 is lifted to 26.5, but its derivatives from the left and right are -25 and +17. Changing valleySmooth above zero is meant to smooth that corner. The clamp on the inactive branch makes each side supply only half of its original slope and leaves a tangent discontinuity.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/bases/Quatrefoil.tsx
- size: function
- cause: smoothing branches already clamped at the junction
- confidence: sure

## Odd sample counts break the promised rotational symmetry
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:213 (splineVertices)
- scenario: Set samples to 49 on either spline base, or on quatrefoil. The sampling grid includes the right cardinal vertex but cannot include its opposite or quarter-turn counterpart. Even with every radius equal, the resulting 49-sided outline cannot have half-turn symmetry. For the default profiles, opposite tips are also sampled at different radii.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/bases/Quatrefoil.tsx
- size: function
- cause: whole-circle grid unaligned with symmetry sectors
- confidence: sure

## Maximum opposite puzzle sockets pinch the badge into two pieces
- where: packages/ui/src/components/Badge/bases/Puzzle.tsx:47 (maxTabSize)
- scenario: Set left and right to 'in', top and bottom to 'flat', and tabSize to 40. The clamp selects 50 / 1.62, so both socket tips reach the center. With the default even arcSamples, both arcs sample that tip, and the filled body has zero-width connection between its upper and lower portions. The cap should retain a gap between the sockets.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/bases/Puzzle.tsx
- size: line
- cause: inclusive clamp at the socket contact threshold
- confidence: sure

## Polygon badges leave content outside narrow outlines
- where: packages/ui/src/components/Badge/bases/Polygon.tsx:20 (Polygon)
- scenario: Use a clockwise diamond with vertices [50,0], [100,50], [50,100], [0,50] and a wide rectangular icon or label. The base keeps only fixed 4px left/right insets, so the content corners extend beyond the sloping body even though the proportional outline could grow to fit them.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/bases/Polygon.tsx, packages/ui/src/components/Badge/bases/inscribedRect.ts
- size: design
- cause: fixed insets for arbitrary proportional polygons
- confidence: sure

## Pinched rounded rectangles reserve no space for the vertical squeeze
- where: packages/ui/src/components/Badge/bases/RoundedRect.tsx:228 (RoundedRect)
- scenario: Set erosion to 0 and pinch to 1 for a 40 by 16 px rectangular icon. Even with the default 6px horizontal and 1px vertical badge padding, the base adds just 4px horizontally per side. In the resulting roughly 60px-wide badge, the diamond has about 6px of vertical extent at the icon's left and right edges, so the icon corners sit outside the body.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/bases/RoundedRect.tsx
- size: design
- cause: static insets ignore pinch
- confidence: sure

## Ribbon padding falls short of deep inward notches
- where: packages/ui/src/components/Badge/bases/Ribbon.tsx:54 (sideInsetCss)
- scenario: Use a ribbon with an inward left end, a flat right end, and a 40px taper. The inset is 32px. With default 6px horizontal badge padding and 80px of content, the taper fits below the half-width cap, but the left notch reaches 2px into the content at the centerline.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/bases/Ribbon.tsx
- size: line
- cause: insets are a fraction of the notch depth
- confidence: sure

## Content fitting rejects feasible fits in small proportional outlines
- where: packages/ui/src/components/Badge/bases/inscribedRect.ts:66 (fitAxis)
- scenario: Make a circular quatrefoil with spikeR, lobeR, and valleyR all 2 or set both tip erosions to 1 and valleyR to 2. With an ordinary label the floor puts content across the outline. Every candidate inside the circle uses at most 4 percent of each axis, so fitAxis rejects all candidates at its 95 percent padding cutoff and fitTouching returns the original insufficient floor. A finite fit exists.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/bases/inscribedRect.ts
- size: line
- cause: padding cutoff below the feasibility threshold
- confidence: sure

## Public quadrant B-spline evaluator clamps instead of repeating
- where: packages/ui/src/components/Badge/bases/OctantBSpline.tsx:145 (octantBSplineRadius)
- scenario: Use matching end anchors at s = 0 and 1 with radius 40, and an interior anchor at s = 0.5 with radius 20, all at weight 1. The documented period of 1 implies equal results at 0 and 2. The former evaluates to about 33.33, while the latter converges to the end of the knot domain and returns about 26.67. The renderer performs its own wrapping, so the discrepancy affects users of the public radius evaluator.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/bases/OctantBSpline.tsx
- size: line
- cause: periodic controls with a clamped evaluator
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

<!-- done: 10 findings, files read: 14 -->
