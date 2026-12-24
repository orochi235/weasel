## Mesh conversion drops the requested interpolation space
- where: packages/renderer/src/meshPaint/meshPaint.ts:170 (meshFromStops)
- scenario: Call the public meshFromStops with red and blue at offsets 0 and 1 and space 'oklab', then render the returned paint. The paint has no interpolate field, so ensureBake uses 'rgb' and displays a different midpoint. The higher-level withPaintKind happens to restore the field on its own path.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/meshPaint.ts
- size: line
- cause: interpolation space only used when sampling clipped endpoints
- confidence: sure

## A retained corner handle throws after its patch is removed
- where: packages/renderer/src/meshPaint/handles.ts:145 (moveMeshHandle)
- scenario: Begin dragging a corner of the second patch and replace the mesh during the gesture with a one-patch version, such as through undo. Passing the retained handle with the updated paint dereferences patches[1].points and throws. The companion meshHandlePoints already allows missing patches and the move should safely ignore the obsolete reference.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/handles.ts
- size: function
- cause: unchecked retained patch reference
- confidence: sure

## Coincident tensor interiors from separate patches move together
- where: packages/renderer/src/meshPaint/handles.ts:97 (meshHandles)
- scenario: Two overlapping tensor patches with independently authored boundaries have an interior control at the same coordinates. The editor exposes one handle for both, so adjusting one patch deforms the other. Interior points are private to each net and cannot be shared seam points.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/handles.ts
- size: line
- cause: seam-point grouping includes interior controls
- confidence: sure

## A mirrored mesh reverses the colors around a recovered hard stop
- where: packages/renderer/src/meshPaint/meshPaint.ts:198 (meshStops)
- scenario: Make a red-left, blue-right two-band mesh with a hard break at x=0.5 and mirror its patch points using x = 1 - x. The rendered mesh is blue-left and red-right. Its recovered ramp lists red before blue at 0.5 because corner 1 always sorts as the ending corner. As a result the ramp ramps toward red on the left and leaves the break from blue on the right, where it should have two flat bands.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/meshPaint.ts
- size: line
- cause: tie break assumes each patch walks left to right
- confidence: sure

## A group alpha bias paints the empty gaps between patches
- where: packages/renderer/src/meshPaint/meshShader.ts:56 (MESH_FRAG_SRC)
- scenario: Use two separated opaque patches within one filled rectangle and apply a group color matrix with positive alpha bias. The middle of the gap samples an all-zero texel inside the bake box and comes out with positive alpha, visibly filling space the mesh does not cover. The same area beyond the box stays transparent.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts, packages/renderer/src/meshPaint/meshPaint.ts, packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: design
- cause: baked texels conflate absent coverage and transparent paint
- confidence: sure

## The mesh type guard narrows a checked Paint to never
- where: packages/renderer/src/meshPaint/meshPaint.ts:51 (isMeshGradientPaint)
- scenario: Check a renderer Paint with isMeshGradientPaint and then access paint.patches in the true branch. TypeScript reduces Paint & MeshGradientPaint to never because the closed Paint discriminant has no mesh-gradient member. An ordinary consumer cannot use the narrowed fields and has to cast through unknown, as SceneGradientHandles already does after converting frames.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/meshPaint.ts
- size: design
- cause: predicate intersects incompatible discriminants
- confidence: sure

## A draw kind with only one frame converter typechecks but throws at registration
- where: packages/renderer/src/paintKindTypes.ts:120 (PaintDrawKind)
- scenario: Declare a custom PaintDrawKind with id and toLocalUnits and pass it to registerPaintDrawKind. The declared type accepts it because both converter fields are independently optional, but registration throws because toBoundsUnits is missing. The type should require both converters together.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKindTypes.ts
- size: design
- cause: paired slots modeled as independent optional methods
- confidence: sure

## Files read
packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/surface.ts
packages/renderer/src/paintKindTypes.ts
<!-- done: 7 findings, files read: 7 -->
