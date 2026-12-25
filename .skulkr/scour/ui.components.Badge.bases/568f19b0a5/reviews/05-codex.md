## Closely spaced spline handles can send the outline through its center
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:176 (evalCompiled)
- scenario: Set three anchors to (0,48), (0.01,30), and (1,46) with unit weights. The steep descent over the first 1% carries into the long next span and produces large negative radii, so the outline crosses the center and samples the opposite octant. The badge should retain a nonnegative radial silhouette when moving these handles.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: unconstrained cubic interpolation
- confidence: sure

## The public quadrant B-spline radius does not repeat
- where: packages/ui/src/components/Badge/bases/OctantBSpline.tsx:145 (octantBSplineRadius)
- scenario: Build the radius function with the default quadrant anchors and evaluate at 1.25. It saturates at the far end of the extended curve or evaluates within the phantom tail, instead of returning the radius at 0.25 as its period-1 contract requires. A caller sweeping multiple quadrants using the exported function gets a different outline from Badge.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: inverse evaluator receives an unwrapped coordinate
- confidence: sure

## A tall powerline badge can put its puzzle socket through the content
- where: packages/ui/src/components/Badge/bases/Powerline.tsx:65 (insets)
- scenario: Set depth to -30, rightEdge to puzzle and leftEdge to flat on a 50 px tall segment. The right socket reaches 30 px into the body, while the inset uses a 20 px height and sees a cut of only 14 px. The computed right inset is 14 px, so content at the right edge can intrude into the cutout.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/useInsets.ts
- size: function
- cause: inward clearance uses a fixed reference height
- confidence: sure

## Quatrefoil valley smoothing leaves a sharp corner at the valley
- where: packages/ui/src/components/Badge/bases/Quatrefoil.tsx:110 (quatrefoilRadius)
- scenario: With the default linear segment shapes and valleySmooth enabled, the spike branch has slope -50 just left of s=0.5 and the lobe branch has slope 34 just right. The other branch is clamped flat in each case. Smooth max halves the respective slopes at the join, leaving a jump from -25 to 17 where the option promises to smooth the corner.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: smoothing combines branches that themselves have derivative discontinuities
- confidence: sure

## Permitted sample counts break the symmetry of the rendered spline and quatrefoil
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:218 (splineVertices)
- scenario: Set samples to 49 on an octant spline or quatrefoil. The rendered polygon has a vertex at the right cardinal but none at the opposite cardinal or at any diagonal. Rotating it 180 degrees gives a different polygon. The promised octant symmetry should hold for the rendered silhouette at every supported sample count.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/bases/Quatrefoil.tsx
- size: function
- cause: global angular sample count need not be divisible by the symmetry order
- confidence: sure

## Weighting an interpolating spline can introduce a corner at an interior handle
- where: packages/ui/src/components/Badge/bases/OctantSpline.tsx:147 (compileSpline)
- scenario: Use three equally spaced anchors with radii 48, 30, 46, and give the middle anchor weight zero. Its second derivative is replaced with zero while only the outer endpoint equations are re-solved. The one-sided middle slopes become -54 and 48, producing a sharp corner where lowering the weight is documented to ease the bend.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: multiplying solved second derivatives breaks first-derivative continuity
- confidence: sure

## Opposing puzzle sockets can touch and pinch the body into two lobes
- where: packages/ui/src/components/Badge/bases/Puzzle.tsx:46 (maxTabSize)
- scenario: Set the top and bottom to in, the other sides to flat, and tabSize to 40. The cap makes both socket apexes land at (50,50), and the default even arcSamples includes both apexes. The outline touches itself and its bridge has zero width, although the documented cap should keep the sockets apart.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: inclusive cap at the tangency radius
- confidence: sure

## The floor-fit shortcut accepts content wholly outside the outline
- where: packages/ui/src/components/Badge/bases/inscribedRect.ts:110 (fitTouching)
- scenario: A quatrefoil with spikeR, lobeR and valleyR all 20 has its entire outline within x=30..70. With a 20 px label and effective left/right floor padding of 114/14 px, the label starts at x≈77 in viewBox units and lies outside the fill. No outline sample lies inside the label, so fitting returns that floor unchanged instead of growing the opposite padding to bring the label into the silhouette. The badge's own asymmetric padding counts toward this floor.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: boundary intersection check omits interior containment
- confidence: sure

## Ribbon notch padding can leave content beyond the fill
- where: packages/ui/src/components/Badge/bases/Ribbon.tsx:52 (sideInsetCss)
- scenario: Use a left inward end, right flat end and taperWidth 24 with a wide label and zero user padding. The body reaches 24 px inward at mid-height but the left inset reserves only 19 px. The label box protrudes 5 px through the notch at mid-height even though there is enough space to fit it with more padding.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: inset reserves a fraction of the inward notch depth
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
