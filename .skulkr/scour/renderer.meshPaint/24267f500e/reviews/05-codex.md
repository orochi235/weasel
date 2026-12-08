## An empty gradient becomes a visible black mesh
- where: packages/renderer/src/meshPaint/meshPaint.ts:136 (meshFromStops)
- scenario: Switch an empty-stop gradient to mesh through the paint kind picker. The ramp samples as transparent, but the conversion seeds a curved patch with opaque black and lighter corners. The converted paint should preserve the empty gradient's transparency.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mesh seed used as the empty-stop fallback
- confidence: sure

## A hard stop at the right endpoint loses its final color
- where: packages/renderer/src/meshPaint/meshPaint.ts:145 (meshFromStops)
- scenario: Convert stops 0 red, 1 red, 1 blue. The zero-width pair is skipped and no end pad is generated, so the only patch is red even at x=1. The gradient sampler chooses blue at t=1.
- evidence: read
- severity: low
- fix:
- size: design
- cause: last coincident stop has no patch encoding
- confidence: sure

## Mesh shaders stretch small positive paint extents
- where: packages/renderer/src/meshPaint/meshShader.ts:41 (MESH_FRAG_SRC)
- scenario: Zoom into a 0.00005-unit-wide local mesh so it spans hundreds of device pixels. The right edge samples t.x=0.5, and fragments just beyond the intended mesh can also sample the texture. The shader should use the actual positive bake width for sampling and clipping.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: line
- cause: fixed minimum denominator changes valid paint extents
- confidence: sure

## Group color transforms skip mesh fills
- where: packages/renderer/src/meshPaint/meshShader.ts:47 (MESH_FRAG_SRC)
- scenario: Apply a group color matrix that swaps red and blue over a mesh fill and a solid fill. The solid responds, while the mesh shader has no color-matrix uniforms and returns the original bake colors. The group transform should apply to both fills.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/meshPaint.ts, packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: function
- cause: color-matrix operation absent from mesh programs
- confidence: sure

## A zero subdivision count returns an infinite rectangle
- where: packages/renderer/src/meshPaint/surface.ts:164 (patchBounds)
- scenario: Pass a valid unit-square patch and steps=0 to request an unsubdivided bound. Neither loop runs, so the result starts at positive infinity with negative infinite extents. The function should return a finite enclosing box or reject the invalid count explicitly.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked subdivision count
- confidence: sure

## Reordering hard-break bands turns a hard break into two color ramps
- where: packages/renderer/src/meshPaint/meshPaint.ts:176 (meshStops)
- scenario: Put a solid blue right-half band before a solid red left-half band in the patch array. The extracted stops at x=0.5 sort blue before red because they arrived in that order, so converting to a gradient blends red to blue on both sides. The red band ends at the shared offset and the blue band starts there, so the red stop should come first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coincident stop ordering follows patch array order
- confidence: sure

## A mesh with missing point or patch data throws during rendering
- where: packages/renderer/src/meshPaint/meshPaint.ts:249 (bindMesh)
- scenario: Load document paint data containing a mesh kind with the patches list omitted, or a patch with its points list omitted. The registry's swatch skips missing lists, but drawing calls .some on the missing list or reads .length from missing points. A bounds mesh can throw even earlier while mapping its points. The frame should draw the valid patches, if any.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/surface.ts
- size: function
- cause: render and bounds resolution assume document mesh lists exist
- confidence: sure

## Large translations merge distinct mesh handles
- where: packages/renderer/src/meshPaint/handles.ts:48 (near)
- scenario: Translate two neighboring one-unit patches in world space by x=2,000,000,000. Controls and corners from different patches up to two units apart now compare equal, so dragging one corner can pull an unrelated corner onto it. Translation should preserve which stored points belong to each handle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coincidence tolerance scales with distance from the origin
- confidence: sure

## Editing a mesh in place can leave its previous colors on screen
- where: packages/renderer/src/meshPaint/meshPaint.ts:234 (ensureBake)
- scenario: Render a mesh, replace mesh.patches[0].colors with a new tuple, then render the same mesh object at the same size. The mesh type allows this assignment, and the bake lookup hits the previous texture despite the color edit. Direct rendering should use the edited patch colors.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cache identity omits mutable patch and interpolation data
- confidence: sure

## Singular paint transforms can bake and evict textures for a skipped draw
- where: packages/renderer/src/meshPaint/meshPaint.ts:251 (bindMesh)
- scenario: A flattened paint frame has no inverse. Drawing a series of distinct meshes in that frame still rasterizes each at the default bake size, uploads it and inserts it into the eviction cache before returning null. Those draws should skip texture allocation and leave textures for visible meshes resident.
- evidence: read
- severity: low
- fix:
- size: function
- cause: invertibility check runs after cache population
- confidence: sure

## Mesh XML writes unescaped attribute values
- where: packages/renderer/src/meshPaint/meshPaint.ts:326 (meshGradientXml)
- scenario: Call the public XML helper with the id "mesh&ink" and a valid seed mesh. The helper produces an invalid XML attribute with a bare ampersand, so the returned element cannot be parsed. The id should survive XML parsing as supplied.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unescaped XML attribute interpolation
- confidence: sure

## Files read

packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/surface.ts

<!-- done: 11 findings, files read: 6 -->
