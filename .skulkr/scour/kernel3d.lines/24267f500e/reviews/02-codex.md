## A fully visible closed run can lose its closing join
- where: packages/kernel3d/src/lines/pack.ts:90 (windowRun)
- scenario: Supply a closed square whose point list repeats its first point at the end, with no trim. The zero-length closing edge is skipped by curveSpan, so windowRun returns an open run with two butt ends at the first corner. A fully covered closed run should keep the join there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: closure inferred from the terminal segment index
- confidence: sure

## Trimming by subpath targets the wrong run after a one-point subpath
- where: packages/kernel3d/src/lines/pack.ts:69 (visibleRuns)
- scenario: A line contains a one-point run followed by two drawable runs. A trim from { subpath: 1 } to { subpath: 2 } should draw the first drawable run, which has authored index 1. Filtering before building the length table shifts the indices and draws the second drawable run instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: degenerate runs removed before resolving authored trim positions
- confidence: sure

## A straight arrow can split into two pieces under perspective
- where: packages/kernel3d/src/lines/pass.glsl.ts:96 (LINE_VS)
- scenario: A single segment approaches the camera from clip w=2 to w=1 and projects onto x=0 to x=100 CSS pixels. At default width the head base is at x=84, but the shader uses the average screen density to cut the shaft at world fraction 0.856, which projects to x≈74.8. The shaft should meet the head.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: average screen density used to invert nonlinear perspective
- confidence: sure

## A depth-aligned last segment gives different shaft layouts within one arrow
- where: packages/kernel3d/src/lines/pass.glsl.ts:74 (LINE_VS)
- scenario: End a bent polyline with two points on the same camera ray. The final segment has zero screen length and draws no head, while preceding segments fall back to their own nonzero densities and may shrink and truncate their shafts for that missing head. The run should make one head and shaft layout decision.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-segment fallback for a degenerate tip projection
- confidence: sure

## A near-clipped neighbor can break the join at a visible corner
- where: packages/kernel3d/src/lines/pass.glsl.ts:117 (LINE_VS)
- scenario: Draw two segments meeting at a visible right angle in projection, with the outgoing endpoint behind the eye. The incoming segment skips the miter because its adjacent point has nonpositive w, while the outgoing segment computes the miter at the shared corner after its far endpoint is clipped to the near plane. Their cross sections disagree and leave a gap or overlap instead of a shared edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: neighbor projection uses unclipped endpoint
- confidence: sure

## Sharp turns leave a notch in an otherwise continuous shaft
- where: packages/kernel3d/src/lines/pass.glsl.ts:128 (LINE_VS)
- scenario: Draw a wide headless polyline turning 160 degrees on screen. The miter is rejected, so each segment ends at its own perpendicular cross section and no geometry fills the outside wedge between them. A continuous stroke needs a bounded join there.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pack.ts, packages/kernel3d/src/lines/pass.glsl.ts
- size: design
- cause: miter-limit fallback emits two butt ends
- confidence: sure

## The arrowhead seam darkens on a translucent arrow
- where: packages/kernel3d/src/lines/pass.glsl.ts:96 (LINE_VS)
- scenario: Draw a straight orthographic black arrow at alpha 0.5 on white. HEAD_OVERDRAW makes the shaft overlap the head and the pass blends both without writing depth. The shared interior reaches alpha 0.75 over transparent black, or 25% white over white, where it should have the same coverage as the rest of the arrow.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pass.glsl.ts, packages/kernel3d/src/lines/pack.ts
- size: design
- cause: internal overlap blended twice
- confidence: sure

## The line pass inherits the host's blend equation
- where: packages/kernel3d/src/lines/pass.ts:134 (createLinePass.draw)
- scenario: A host leaves FUNC_REVERSE_SUBTRACT or MAX active from an earlier pass and draws a semitransparent line. The line pass changes the factors only, so its output still uses the host's equation instead of the documented straight-alpha compositing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blend equations omitted from draw setup and restoration
- confidence: sure

## A shader compilation failure leaks the partially built program
- where: packages/kernel3d/src/lines/pass.ts:56 (link)
- scenario: A driver rejects the fragment shader during first log-depth draw and the host catches the exception to keep rendering. compile deletes only the failed fragment shader. The program and successfully compiled vertex shader escape cleanup, with new objects leaked on another attempt.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shader construction has no cleanup for partial failure
- confidence: sure

## A tip beyond the far plane cuts off the visible shaft early
- where: packages/kernel3d/src/lines/pass.glsl.ts:91 (LINE_VS)
- scenario: Draw a 100-pixel arrow whose last few projected pixels lie beyond the far plane. The shader counts the tip as seen and shortens the shaft by the head allowance. All three head vertices inherit the tip's depth and are clipped, leaving the visible shaft short of the far-plane intersection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: head visibility tests the near plane only
- confidence: sure

## The arrowhead can exceed its configured share of the visible line
- where: packages/kernel3d/src/lines/pass.glsl.ts:93 (LINE_VS)
- scenario: Under an orthographic camera, draw a polyline with a 100-unit leg that projects to 1 pixel followed by a 20-unit leg that projects to 20 pixels. With default settings the 16-pixel head survives a cap based on an estimated 120 screen pixels, even though half the projected length is only 10.5 pixels.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pack.ts, packages/kernel3d/src/lines/pass.ts, packages/kernel3d/src/lines/pass.glsl.ts
- size: design
- cause: total screen length estimated from the final segment's density
- confidence: sure

## A short segment can disappear late in a long line
- where: packages/kernel3d/src/lines/pack.ts:181 (packRun)
- scenario: Draw a headless route that travels 100 million units away and back, then continues one unit laterally near the camera. The final segment's endpoints can be distinct in the camera-relative buffer while its cumulative distances, 200000000 and 200000001, round to the same float32. LINE_VS drops the segment as zero span even when it is plainly visible on screen.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/lines/pack.ts, packages/kernel3d/src/lines/pass.glsl.ts
- size: design
- cause: segment span reconstructed from rounded cumulative lengths
- confidence: sure

## Log depth can make distinct near surfaces share a depth
- where: packages/kernel3d/src/logDepth.ts:41 (weaselLogDepth)
- scenario: In a log-depth scene with near 0.1 and far 1e13, the camera's knee is 1e6. View distances 0.10 and 0.12 both round to 1000000.125 after adding the knee in float32, so the fragments write the same depth even though the ideal log depths are distinct and a floating-point depth buffer can represent them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: small near distances lost in addition to knee
- confidence: sure

## The box collector turns pencil previews into rectangles
- where: packages/kernel3d/src/overlays.ts:28 (collectOverlayBoxes)
- scenario: Publish a pencil insert preview with two diagonal samples. resolveOverlays returns an insertPreview with pencil geometry and the samples' bounds, and collectOverlayBoxes emits those bounds as a rectangle despite the collector's stated exclusion of pencil paths.
- evidence: read
- severity: low
- fix:
- size: line
- cause: generic insert preview check also accepts pencil geometry
- confidence: sure

## An identity pose keeps facing sideways on a vertical path
- where: packages/kernel3d/src/pathMotion3.ts:61 (facing)
- scenario: With orient enabled, send an identity-oriented node up a straight +y path. Both the preferred up and the pose's local +y are parallel to the tangent. The fallback returns the original rotation, leaving local +x pointing horizontally and ignoring any rotationOffset. The node should face along the path with an available perpendicular up direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both up candidates are parallel to the tangent
- confidence: sure

## Path motion drops the receiver of descriptor specialization
- where: packages/kernel3d/src/pathMotion3.ts:81 (pathMotion3)
- scenario: Wrap a descriptor whose forNode method calls this.getBounds to initialize node-specific geometry. Specializing the wrapper invokes the destructured method with undefined as its receiver and throws. The original descriptor's method works when invoked through poseDescriptorForNode.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbound call to descriptor method
- confidence: sure

## A node's screen box ignores data shown by an override
- where: packages/kernel3d/src/pickIndex.ts:45 (screenBoxOf)
- scenario: A bounds resolver switches a box's size when a live data override changes the node's shape. Picking already uses the larger shown box through worldBoxes, but screenBoxOf passes stored data and projects the smaller box, so selection chrome and hit testing disagree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected bounds read stored node data
- confidence: sure

## Ray and marquee queries ignore the spatial regions of the pick index
- where: packages/kernel3d/src/pickIndex.ts:139 (WorldIndex.nearestOnRay), packages/kernel3d/src/pickIndex.ts:160 (WorldIndex.inScreenRect)
- scenario: Point at empty space or sweep a small marquee in a large populated scene. Every node carries mask 1, so the reach tree looks up region index 0, which both queries leave undefined. It traverses the scene as an unconstrained query, and the marquee path projects every eligible box even when almost all are outside the sweep.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: region stored at index 1 for tag bit 0
- confidence: sure

## Files read

packages/kernel3d/src/lines/pack.ts
packages/kernel3d/src/lines/pass.glsl.ts
packages/kernel3d/src/lines/pass.ts
packages/kernel3d/src/logDepth.ts
packages/kernel3d/src/overlays.ts
packages/kernel3d/src/pathMotion3.ts
packages/kernel3d/src/pbt.fixture.ts
packages/kernel3d/src/pickIndex.ts
<!-- done: 18 findings, files read: 8 -->
