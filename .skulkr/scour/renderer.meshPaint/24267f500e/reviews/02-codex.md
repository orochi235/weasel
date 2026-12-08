## Converting an empty gradient to a mesh makes it opaque
- where: packages/renderer/src/meshPaint/meshPaint.ts:136 (meshFromStops)
- scenario: Switching a gradient whose stops array is empty produces an opaque black or gray patch. The shared gradient sampler defines an empty stop list as transparent black.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: opaque seed used for an empty ramp
- confidence: sure

## Mesh conversion changes the color of gradients with transparent stops
- where: packages/renderer/src/meshPaint/meshPaint.ts:148 (meshFromStops)
- scenario: Convert a horizontal gradient from transparent red to opaque blue. At its midpoint the regular gradient is blue at half alpha, but the mesh is purple at half alpha. The stop sampler weights RGB by the endpoints' alpha, while the mesh band's baker interpolates straight RGB before multiplying by the result alpha.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: function
- cause: gradient and mesh use different alpha interpolation
- confidence: sure

## Tiny mesh dimensions stretch the baked image and its coverage
- where: packages/renderer/src/meshPaint/meshShader.ts:41 (MESH_FRAG_SRC)
- scenario: Zoom in on a bounds-space mesh spanning x=0 to x=0.00005. Its right edge samples the middle of its bake, and the shader continues painting past that edge up to x=0.0001. The positive bake width should determine both the sampled fraction and the edge.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: line
- cause: UV denominator floors positive dimensions
- confidence: sure

## Mesh paint ignores its group's color matrix
- where: packages/renderer/src/meshPaint/meshShader.ts:49 (MESH_FRAG_SRC)
- scenario: Apply a grayscale group color matrix over a red mesh-gradient shape and a red linear-gradient shape. The linear gradient becomes gray while the mesh remains red. The paint binder only applies the matrix to programs that declare it, and the mesh program has no matrix or bias.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: function
- cause: mesh shaders omit color matrix uniforms and application
- confidence: sure

## Explicit subdivision counts can make patch bounds invalid or hang
- where: packages/renderer/src/meshPaint/surface.ts:164 (patchBounds)
- scenario: Passing 0 as the subdivision count for a valid square returns infinite origins and negative-infinite extents. A count of 1.5 evaluates the last piece beyond the surface domain and bounds a square out to 4/3. Passing Infinity never leaves the inner loop. The function should bound the given patch or reject an invalid count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked subdivision count
- confidence: sure

## Reordering adjacent patches changes the extracted ramp at a hard edge
- where: packages/renderer/src/meshPaint/meshPaint.ts:176 (meshStops)
- scenario: Take a solid red band on the left and a solid blue band on the right, meeting at x=0.5, and store the blue patch first. Their rendered interiors stay red and blue. The stable sort retains blue before red at the tied offset, so converting the mesh back to a linear gradient introduces a blend across both bands instead of the hard edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equal-offset stops follow patch array order
- confidence: sure

## Dragging a coincident seam control can tear a shared edge
- where: packages/renderer/src/meshPaint/handles.ts:69 (meshHandles)
- scenario: Two side-by-side patches share a vertical cubic edge whose two controls both sit at its midpoint. One patch walks down that edge and the other walks up. The first midpoint control in one patch is paired with the first in the other, but the geometric copies are in reverse order. Dragging that handle moves opposite controls and gives the patches different boundary curves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seam controls matched by coordinate and traversal order
- confidence: sure

## Distinct mesh handles are merged when the mesh is far from the origin
- where: packages/renderer/src/meshPaint/handles.ts:49 (near)
- scenario: Two patches in world coordinates have same-kind handles at (1000000000, 0) and (1000000000.5, 0). The tolerance is about 1 unit and merges the distinct points. With a zoom where the half-unit gap is several screen pixels, dragging either point also moves the other and closes the gap. The same patches translated to the origin retain distinct handles.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coincidence tolerance scales with absolute position
- confidence: sure

## A patch with nonfinite coordinates can blank valid neighboring patches
- where: packages/renderer/src/meshPaint/surface.ts:47 (isValidPatch)
- scenario: A caller supplies a mesh with a valid unit patch and a second 12-point patch whose x coordinates are NaN after failed normalization. The length check accepts both. The invalid patch's bound has x=Infinity and width=−Infinity, so the union's right edge and raster coordinates become NaN and the valid patch paints nothing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: patch validation checks lengths only
- confidence: sure

## SVG round trips turn screen-fixed meshes into world-fixed meshes
- where: packages/renderer/src/meshPaint/meshPaint.ts:316 (meshGradientXml)
- scenario: Export and reimport a mesh with units 'screen', then pan a renderer that supplies a view matrix. The original mesh is fixed on the screen. The exported gradientUnits value is userSpaceOnUse and the reader reconstructs it as 'world', so it pans with the scene.
- evidence: read
- severity: medium
- fix: packages/svg/src/readGradients.ts
- size: function
- cause: mesh XML conflates all absolute coordinate spaces
- confidence: sure

## Files read

packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/surface.ts

<!-- done: 10 findings, files read: 6 -->
