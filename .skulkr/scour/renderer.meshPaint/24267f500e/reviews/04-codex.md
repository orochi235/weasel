## Dragging coincident controls on a shared edge can tear the seam
- where: packages/renderer/src/meshPaint/handles.ts:69 (meshHandles)
- scenario: Give two adjacent patches opposite walks along the same edge and place both cubic controls at that edge's midpoint. The first coincident control in one patch is paired with the first encountered control in the other, which has the opposite role along the seam. Dragging the merged handle off the edge then pulls different parts of the two cubic curves and opens a gap. The paired controls should keep the two copies of the seam geometrically identical.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: control matching ignores shared edge orientation
- confidence: sure

## Small meshes sample the wrong part of the bake when zoomed in
- where: packages/renderer/src/meshPaint/meshShader.ts:41 (MESH_FRAG_SRC)
- scenario: Display a local mesh 0.00005 units wide at a zoom where it covers many pixels. Its actual right edge maps to t.x = 0.5, so the drawing loses the right half of its colors and extends the covered region beyond the patch where the fill geometry allows it. The actual right edge should map to 1.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: line
- cause: fixed minimum denominator overrides positive mesh dimensions
- confidence: sure

## A patch with nonfinite coordinates can suppress healthy patches
- where: packages/renderer/src/meshPaint/surface.ts:47 (isValidPatch)
- scenario: Combine a drawable patch with one that has twelve points whose x coordinates are NaN, as can result from programmatic geometry calculations. The invalid patch passes validation, patchBounds leaves its x extrema at infinities, and meshBounds receives a NaN right edge. The resulting bake maps even the healthy patch to NaN texel x positions and draws nothing. The invalid patch should be skipped.
- evidence: read
- severity: low
- fix:
- size: function
- cause: patch validation only checks list lengths
- confidence: sure

## Zero subdivisions produce invalid bounds and infinite subdivisions never finish
- where: packages/renderer/src/meshPaint/surface.ts:156 (patchBounds)
- scenario: Call the public bounds helper on a valid unit square with steps from configuration. Zero leaves x and y at Infinity and gives negative infinite dimensions, and Infinity prevents the loop from terminating. Even 2.5 subdivides past parameter 1 and includes extrapolated geometry. The subdivision count should be validated or normalized as a positive finite integer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked subdivision count
- confidence: sure

## A transparent stop changes the neighboring color when converted to a mesh
- where: packages/renderer/src/meshPaint/meshPaint.ts:150 (meshFromStops)
- scenario: Convert a horizontal RGB gradient from transparent red to opaque blue. Its ramp interpolates premultiplied stops, so midway it is blue at half opacity. The converted mesh sends the raw corner colors to the baker, which interpolates straight color before premultiplying, so the midpoint becomes purple at half opacity.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: function
- cause: mesh and ramp use different alpha interpolation weights
- confidence: sure

## Converting an empty gradient makes a transparent fill opaque
- where: packages/renderer/src/meshPaint/meshPaint.ts:136 (meshFromStops)
- scenario: Use the gradient kind switch on a gradient with an empty stop list. The ramp is transparent black, but the converter seeds a visible patch with opaque black and shifted corner colors, making the previously invisible fill visible.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty ramp is treated as an opaque solid seed
- confidence: sure

## Mesh-filled paths ignore their group's color matrix
- where: packages/renderer/src/meshPaint/meshShader.ts:50 (MESH_FRAG_SRC)
- scenario: Put a solid-filled path and a mesh-filled path in a group whose color matrix swaps red and blue. The mesh keeps its original colors because neither mesh shader declares the matrix and bias that bindKindColorMatrix supplies to compatible programs. The group transform should reach both paths.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: function
- cause: mesh shaders omit the group color transform
- confidence: sure

## Reusing a corner handle across moves shifts its controls too far
- where: packages/renderer/src/meshPaint/handles.ts:95 (moveMeshHandle)
- scenario: Capture a corner handle at x = 0, move it to x = 10, then use the same handle to move the resulting mesh to x = 11. The corner lands at 11, but its controls move by 10 and then by 11, for 21 units total. They should move by one unit on the second call, keeping their offsets from the corner.
- evidence: read
- severity: low
- fix:
- size: function
- cause: movement delta uses the captured point instead of the input mesh
- confidence: sure

## Binding after resource release creates a cache that cannot be released
- where: packages/renderer/src/meshPaint/meshPaint.ts:211 (cacheFor)
- scenario: Release a paint resource lifetime and bind again using the same context, as the mesh teardown test does. The late onRelease registration runs immediately, while the new cache is still empty. cacheFor then publishes that cache and stores a texture in it. Any subsequent release is idempotent and leaves the texture allocated, while further draws hit the cache that escaped teardown.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKinds.ts, packages/renderer/src/paintResources.ts, packages/core/src/core/paint/meshKind.test.ts
- size: design
- cause: cache publication continues after synchronous lifetime cleanup
- confidence: sure

## Files read

packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/surface.ts

<!-- done: 9 findings, files read: 6 -->
