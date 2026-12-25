## Weighted interpolating splines develop corners at interior anchors
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:149 (compileSpline)
- scenario: Set w2 to 2 with the five default anchors. Multiplying the middle second derivative changes the slopes of its adjoining segments by different amounts, leaving a corner where the documented smooth spline should bend more sharply.
- evidence: read
- severity: medium
- size: function
- cause: reweighting second derivatives after solving slope continuity
- confidence: sure

## Moving two spline anchors close together can produce an extreme radial overshoot
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:94 (solveCubicSpline)
- scenario: Set count to 6 and s5 to 1 and move s4 just left of 1, for example to 0.99. The default radii 46 and 42 then demand a slope near -400 on the last interval while the previous interval is nearly a quarter of the curve. The unconstrained cubic propagates this slope backward and can bulge far outside the supplied anchor radii. Moving s4 onto 1 abruptly removes that bulge.
- evidence: read
- severity: low
- size: design
- cause: unconstrained interpolation across closely spaced anchors
- confidence: likely

## The quadrant B-spline radius evaluator clamps outside its documented period
- where: packages/ui/src/components/Badge/bases/OctantBSpline.tsx:145 (octantBSplineRadius)
- scenario: Compile the default quadrant anchors with extractAnchorPairs({ mode: 'quadrant' }) and sample at 0.5 and 1.5. The documented period of 1 requires the same radius, but 1.5 drives the bisection to its upper endpoint instead of evaluating the interior radius at 0.5.
- evidence: read
- severity: low
- size: line
- cause: missing periodic reduction
- confidence: sure

## Quatrefoil valley smoothing leaves a corner at the junction
- where: packages/ui/src/components/Badge/bases/Quatrefoil.tsx:109 (quatrefoilRadius)
- scenario: With the default linear profiles, the inactive branch stays at valleyR on each side of valleyAt. At the junction smoothMax halves the active branch's slope. The resulting one-sided slopes are -25 and +17, so the valley remains a corner even with the default nonzero smoothing.
- evidence: read
- severity: medium
- size: function
- cause: blending against flat extensions of the active branches
- confidence: sure

## Chamfered corners cut through wide content at the top and bottom of a badge
- where: packages/ui/src/components/Badge/bases/ChamferedRect.tsx:35 (ChamferedRect)
- scenario: A full-height rectangular child with the default 6 px chamfer is inset only 4 px horizontally and 0 px vertically. Its corners extend 2 px past the diagonal at the top and bottom. Increasing chamfer to 12 deepens the overlap while padding stays fixed.
- evidence: read
- severity: medium
- size: function
- cause: fixed insets smaller than the corner cuts
- confidence: sure

## Ribbon padding leaves content inside an inward notch
- where: packages/ui/src/components/Badge/bases/Ribbon.tsx:54 (sideInsetCss)
- scenario: The default inward left end cuts 8 px into a badge wider than 16 px at mid-height, but reserves only 6 px. A rectangular child filling the content box overlaps the cut by 2 px.
- evidence: read
- severity: medium
- size: line
- cause: padding scaled below maximum intrusion
- confidence: sure

## Content fitting accepts a box wholly outside the silhouette
- where: packages/ui/src/components/Badge/bases/inscribedRect.ts:110 (fitTouching)
- scenario: Fit a 10-by-10 child against a centered outline spanning viewBox x=30 through 70 with floor padding left=90 and all other sides zero. The held box spans x=90 through 100. No outline sample falls inside it, so the function returns the floor, leaving the entire child outside even though adding right padding can fit it.
- evidence: read
- severity: medium
- size: function
- cause: boundary exclusion used as containment
- confidence: sure

## Content fitting discards solutions for narrow but nonempty interiors
- where: packages/ui/src/components/Badge/bases/inscribedRect.ts:66 (fitAxis)
- scenario: A centered spline with all radii set to 2 produces a silhouette 4 viewBox units wide. With a 16-by-16 child and the spline's default floor, the boundary crosses the child box. Every candidate fitting rectangle then needs horizontal shares totaling more than 0.95. The function returns the colliding floor even though a sufficiently large box can hold the child.
- evidence: read
- severity: low
- size: line
- cause: rejecting positive usable spans below five percent
- confidence: sure

## A polygon sampler changes its sampled outline when the caller edits the input vertices
- where: packages/ui/src/components/Badge/bases/polygonSampler.ts:33 (polygonSampler)
- scenario: Reuse a mutable vertices array for an editable polygon and move its second vertex after building a sampler. bodyPath and accumulated lengths still describe the old outline while perimeterAt reads the moved vertex. The same sampler draws one outline and places perimeter effects on another.
- evidence: read
- severity: medium
- size: line
- cause: live vertex reads paired with cached geometry
- confidence: sure

## Full pinch leaves vertical edges when the badge also has rounded corners
- where: packages/ui/src/components/Badge/bases/RoundedRect.tsx:222 (RoundedRect.build)
- scenario: Render a wide badge with default erosion 0.16 and pinch 1. The effective pinch becomes 0.84, so a positive portion of each vertical side remains. The documented full pinch collapses those sides to the centerline.
- evidence: read
- severity: medium
- size: line
- cause: attenuating pinch by erosion even when straight sides remain
- confidence: sure

## Odd sample counts break the spline and quatrefoil outlines' rotational symmetry
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:213 (splineVertices)
- scenario: Choose samples=49 for an octant spline or B-spline, or samples=25 for a quatrefoil. The evenly spaced sample angles include the right cardinal direction but omit the left cardinal direction and cannot map onto themselves under a quarter turn. The polygon can have a tip on one side and a clipped chord on the opposite side despite the documented symmetry.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/bases/Quatrefoil.tsx
- size: line
- cause: accepting sample counts incompatible with the symmetry period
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

<!-- done: 11 findings, files read: 14 -->
