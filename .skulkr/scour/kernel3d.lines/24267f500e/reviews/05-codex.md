## Repeated closing points break closed-line joins
- where: packages/kernel3d/src/lines/pack.ts:90 (windowRun)
- scenario: Pass a single closed square whose last point repeats its first, as in many imported polygon rings. Even with no trim, curveSpan ends at the last nonzero edge, so windowRun takes the partial-run branch and returns an open run. Its coincident free ends fall back to square caps, leaving a gap outside the closing corner instead of a miter. The whole-run branch can also retain zero-length edges at interior corners.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pack.ts
- size: function
- cause: closure and neighbor lookup depend on zero-length edges
- confidence: sure

## Near-plane crossings give one arrow multiple shaft widths
- where: packages/kernel3d/src/lines/pass.glsl.ts:74 (LINE_VS main)
- scenario: Let a multi-segment arrow go behind the eye and then re-enter the view on its final segment. With its tip visible and the preceding point behind the eye, the shared density calculation is skipped. Each segment uses its own density for the head cap and shaft cut, so a short projected segment can narrow or end early while the terminal segment draws its head using a different scale.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pass.glsl.ts
- size: function
- cause: per-segment fallback for a run-wide layout
- confidence: sure

## A translucent arrow has a darker stripe where its shaft meets the head
- where: packages/kernel3d/src/lines/pass.glsl.ts:95 (LINE_VS main)
- scenario: Draw a straight, constant-depth arrow at 50% opacity. HEAD_OVERDRAW extends the shaft into the head, and both triangles blend into the same pixels because the pass leaves depth writes off. The overlap has 75% coverage while the rest of the arrow has 50%.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pass.glsl.ts, packages/kernel3d/src/lines/pass.ts
- size: design
- cause: seam overlap composites the same line twice
- confidence: sure

## The line pass inherits an incompatible blend equation from its host
- where: packages/kernel3d/src/lines/pass.ts:134 (createLinePass draw)
- scenario: Call draw after a host pass that leaves FUNC_REVERSE_SUBTRACT active. The line pass sets source-over blend factors but keeps the subtract equation, so drawing an opaque white line can yield black or transparent pixels instead of white.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pass.ts
- size: function
- cause: blend factors set without blend equations
- confidence: sure

## Shader compilation failure leaks resources during line-pass setup
- where: packages/kernel3d/src/lines/pass.ts:57 (link)
- scenario: A driver rejects the fragment shader during initial creation or the first log-depth draw. The exception exits link with its newly allocated program and successfully compiled vertex shader still live. Retrying the log-depth draw repeats both allocations.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/lines/pass.ts
- size: function
- cause: partial program construction lacks cleanup
- confidence: sure

## Ray and marquee queries skip the pick tree's spatial filter
- where: packages/kernel3d/src/pickIndex.ts:139 (WorldIndex.nearestOnRay), packages/kernel3d/src/pickIndex.ts:160 (WorldIndex.inScreenRect)
- scenario: Pick in a scene with thousands of separated, finite boxes. EVERY is mask 1, so the reach tree reads regions[0]. Both queries put their spatial filter at index 1, leaving index 0 undefined. The tree accepts every tagged box and runs the exact tests across the scene, even when the query misses every object or the first hit shortens the ray.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pickIndex.ts
- size: line
- cause: query region stored at the wrong tag-bit index
- confidence: sure

## Screen bounds disagree with picking under data overrides
- where: packages/kernel3d/src/pickIndex.ts:45 (screenBoxOf)
- scenario: Supply a bounds callback that uses node data for width, then preview a wider width through a scene data override. The pick index boxes nodeAsShown through worldBoxes, so the preview's expanded area can be picked. screenBoxOf passes the stored node to the callback, so its chrome still outlines the old width.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pickIndex.ts
- size: function
- cause: screen-box lookup applies pose overrides only
- confidence: sure

## Vertical path motion can leave the node pointing sideways
- where: packages/kernel3d/src/pathMotion3.ts:61 (pathMotion3 facing)
- scenario: Follow a straight +Y lift with orient true, default up and an identity pose. Both the requested up and the fallback pose's local +Y are parallel to the path. The function returns the identity rotation, leaving local +X horizontal even though it should point along the lift. Any requested rotation offset is skipped as well.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pathMotion3.ts
- size: function
- cause: parallel-up fallback abandons tangent alignment
- confidence: sure

## Perspective can pull an arrowhead and its shaft apart
- where: packages/kernel3d/src/lines/pass.glsl.ts:111 (LINE_VS main)
- scenario: Draw a straight arrow spanning 100 projected pixels whose clip w drops from 10 at its start to 1 at its tip. A default 16-pixel head starts at pixel 84. The shaft cuts at world fraction 0.856, which projects to about pixel 37 because clip-space interpolation is divided by interpolated w. The intended seam overlap becomes a visible gap.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pass.glsl.ts
- size: function
- cause: screen distance converted to world fraction using average density
- confidence: sure

## Line arrows can exceed their requested screen-length cap
- where: packages/kernel3d/src/lines/pass.glsl.ts:89 (LINE_VS main)
- scenario: Project a right-angle arrow whose first 100 local units cover 2 pixels and whose last local unit covers 8 pixels, for example by foreshortening the first segment. The default head covers 16 pixels, exceeding half the actual 10-pixel path. The cap uses 8 pixels per unit for the entire 101-unit run instead of the projected length.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pack.ts, packages/kernel3d/src/lines/pass.glsl.ts, packages/kernel3d/src/lines/pass.ts
- size: design
- cause: terminal segment's projection scale substitutes for total screen length
- confidence: sure

## An arrowhead's base can show through an occluder
- where: packages/kernel3d/src/lines/pass.glsl.ts:103 (LINE_VS main)
- scenario: Point a straight arrow toward the camera across an opaque plane, with its tip nearer than the plane and its head base on the farther part of the projected segment. The entire head receives the tip's clip z and w. The base passes the depth test and draws over the plane where the line is behind it.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pass.glsl.ts
- size: function
- cause: head extrusion keeps tip depth across the full triangle
- confidence: sure

## Short segments can vanish after a long line run
- where: packages/kernel3d/src/lines/pack.ts:181 (packRun)
- scenario: Pack an unheaded run from (-100000000, 0, 0) through (0, 0, 0) to (0, 1, 0), with the camera focused near the origin. The last segment's positions remain distinct after rebasing, but its start and end lengths both round to 100000000 in the Float32Array. The shader sees a zero span and culls the visible one-unit edge.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pack.ts, packages/kernel3d/src/lines/pass.glsl.ts
- size: design
- cause: segment span recovered from rounded cumulative lengths
- confidence: sure

## A large log-depth knee collapses the usable GPU depth range
- where: packages/kernel3d/src/logDepth.ts:41 (weaselLogDepth)
- scenario: Use the exported LogDepth helper with knee 1e10 and far 100 to keep the visible range in the nearly linear portion. Once the uniform is converted to float32, knee and knee plus far coincide. Adding a visible distance to knee also rounds away, so every visible fragment writes depth 1, while the CPU helper gives distinct depths.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/logDepth.ts
- size: function
- cause: float32 rounds away differences before the logarithm
- confidence: sure

## Pencil previews produce boxes despite the overlay helper's path exclusion
- where: packages/kernel3d/src/overlays.ts:28 (collectOverlayBoxes)
- scenario: Publish an insertPreview of shape pencil with two diagonal samples. resolveOverlays returns insertPreview with pencil geometry, and the helper emits its bounding rectangle because it tests only the outer variant. The module documents pencil paths as excluded from its box output.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/overlays.ts
- size: line
- cause: insert preview filter ignores resolved geometry kind
- confidence: sure

## An infinite property-test run count reaches the runner and timeout
- where: packages/kernel3d/src/pbt.fixture.ts:14 (runs)
- scenario: Set WEASEL_PBT_RUNS=Infinity in the test environment. The numeric conversion passes the positive check and returns an infinite target, and timeoutFor gives the test an infinite timeout instead of a finite budget. The environment override should accept a finite positive run count.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/pbt.fixture.ts
- size: line
- cause: positivity check accepts Infinity
- confidence: sure

## Line clipping differs from the drop behavior documented for hosts
- where: packages/kernel3d/src/lines/pass.glsl.ts:49 (LINE_VS main)
- scenario: Draw an unheaded segment that starts behind the eye and ends visibly in front of the near plane. The README says the segment is dropped when an end is behind the eye. The shader clips the straddling segment and draws its visible portion, so a host relying on the documented drop still sees it.
- evidence: read
- severity: low
- fix: packages/kernel3d/README.md
- size: line
- cause: documentation still describes the previous clipping behavior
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

<!-- done: 16 findings, files read: 8 -->
