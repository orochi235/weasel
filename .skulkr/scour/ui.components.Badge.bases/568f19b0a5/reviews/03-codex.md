## Interpolating spline can swing through the center between nonnegative anchors
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:227 (splineVertices)
- scenario: Use three equally spaced anchors with radii 50, 0, 0 and unit weights. The middle anchor has a negative slope, so the radius goes negative between the last two anchors. The displayed polygon enters the opposite octant and crosses itself at the center instead of tracing a radial outline.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unbounded cubic interpolation of radii
- confidence: sure

## Interior spline weights can turn a smooth anchor into a corner
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:149 (compileSpline)
- scenario: Set count to 3, s1 to 0.5, radii to 40, 20, 30 and w1 to 2. The middle second derivative is nonzero. Doubling it and recomputing only the endpoint rows breaks the middle tridiagonal equation that equates incoming and outgoing first derivatives. The weighted bend visibly kinks instead of remaining a smooth bend.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: weights applied after solving the continuity constraints
- confidence: sure

## Quadrant B-spline radius clamps outside its first period
- where: packages/ui/src/components/Badge/bases/OctantBSpline.tsx:145 (octantBSplineRadius)
- scenario: Build the exported radius function with default quadrant anchors and evaluate it at 0.5 and 1.5. The second call converges to the terminal radius, while the first samples near the lower interior controls. The documented period-1 curve should give the same answer at both positions.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing phase wrap in exported radius function
- confidence: sure

## Sample counts can break the rendered octant symmetry
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:218 (splineVertices)
- scenario: Set samples to 49 on an octant spline or B-spline. There is a vertex at the right cardinal and no corresponding vertex at the left cardinal, where the polygon crosses a chord instead. The body and perimeter sampler lose the documented symmetry. The same problem occurs for quatrefoil with samples set to 25.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/bases/Quatrefoil.tsx
- size: function
- cause: uniform sampling grid is independent of the symmetry axes
- confidence: sure

## Tall powerline puzzle sockets can cut past the reserved padding
- where: packages/ui/src/components/Badge/bases/Powerline.tsx:65 (Powerline.insets)
- scenario: Set depth to 22, leftEdge to puzzle, rightEdge to concave-chevron, and use a badge with 60 px of height. The built left socket reaches 22 px inward, while the inset calculation samples a 20 px edge whose socket reaches only 14 px. The opposing concave chevron contributes an average of -11 px, so the centering shift is negative and left padding stays below 22 px. With padding={0}, centered multiline content spanning the socket can cross the outline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: typical-height cap used as an inward-depth floor
- confidence: sure

## Ribbon insets can leave full-height content in the notch
- where: packages/ui/src/components/Badge/bases/Ribbon.tsx:50 (sideInsetCss)
- scenario: Use a ribbon with left inward, taperWidth 20, padding={0}, and a solid rectangular child 80 px wide. The box is wide enough for the full 20 px notch and reserves only 16 px on the left. At mid-height 4 px of the child crosses the cutout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inset is a fraction of the inward cut depth
- confidence: sure

## Pinched rounded rectangles can lose the center apex in the drawn path
- where: packages/ui/src/components/Badge/bases/RoundedRect.tsx:178 (pinchedSampler)
- scenario: Build a 201 by 20 badge with erosion 0 and pinch 1. The top center is at source length 100.5 px, which is neither a segment break nor on the 442/240 px sample grid. The drawn path cuts off the top cusp with a chord below y=0, while perimeterAt still follows the warped edge through y=0.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pinch introduces cusps absent from the source breakpoints
- confidence: sure

## Outline fitting can accept content entirely outside the silhouette
- where: packages/ui/src/components/Badge/bases/inscribedRect.ts:110 (fitTouching)
- scenario: Use an octant spline with constant radius 20, a 10 by 10 child and CSS padding of 200 px on the left with zero on the other sides. Including the base insets places the child past viewBox x=89, outside the circle whose rightmost x is 70. The no-interior-samples check accepts the original padding even though a larger right inset could bring the content inside the circle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absence of boundary samples is mistaken for containment
- confidence: sure

## Outline fitting rejects feasible rectangles in small centered silhouettes
- where: packages/ui/src/components/Badge/bases/inscribedRect.ts:66 (fitAxis)
- scenario: Use an octant spline with all active radii set to 2 and a 40 by 20 child. Each inscribed rectangle spans at most 4 percent of each viewBox axis. The 0.95 cutoff rejects every candidate and the original padding is returned, even though a sufficiently large box can contain the child.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cutoff rejects positive available spans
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

<!-- done: 9 findings, files read: 14 -->
