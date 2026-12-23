## Edge handles weld controls from different curves
- where: packages/renderer/src/meshPaint/handles.ts:97 (meshHandles)
- scenario: Two patches have the same edge endpoints and the same control next to one endpoint, but the other control differs so their edges bow differently. The common control becomes one handle and dragging it also changes the other curve. Controls should be shared only when both patches carry the same cubic edge.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/handles.ts
- size: function
- cause: edge comparison omits the opposite control
- confidence: sure

## Dragging a tolerance-welded corner can pull apart its seam controls
- where: packages/renderer/src/meshPaint/handles.ts:146 (moveMeshHandle)
- scenario: Two patches have seam corners separated horizontally by half the handle tolerance and store identical seam controls. Dragging the welded corner snaps both copies to the same destination, but each copy carries its adjoining control by a different horizontal delta. The shared controls become distinct, so the seam curves diverge instead of staying joined.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/handles.ts
- size: function
- cause: independent translation of shared controls
- confidence: sure

## Moving a retained corner handle can throw after patch removal
- where: packages/renderer/src/meshPaint/handles.ts:145 (moveMeshHandle)
- scenario: A caller retains a corner handle from the second patch, then replaces the mesh with a one-patch version while an edit is open. Passing that handle and the current mesh throws on the missing patch, even though meshHandlePoints handles absent patches and moving a control with the same missing patch simply skips it.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/handles.ts
- size: function
- cause: unchecked references into the current topology
- confidence: sure

## Converted meshes ignore the requested interpolation space
- where: packages/renderer/src/meshPaint/meshPaint.ts:170 (meshFromStops)
- scenario: A caller uses the exported meshFromStops with an ordinary red-to-blue stop list and 'oklab', then draws the returned mesh. Its interpolate field is absent, so ensureBake blends in RGB and the midpoint differs from the source ramp. The returned mesh should carry the requested space.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/meshPaint.ts
- size: line
- cause: interpolation option dropped from the returned paint
- confidence: sure

## A hard stop at the far edge loses its last color
- where: packages/renderer/src/meshPaint/meshPaint.ts:168 (meshFromStops)
- scenario: Convert stops at 0 red, 1 red, and 1 blue. The ramp sampler returns blue at 1 and the linear shader clamps positions past 1 to that color. The conversion drops the zero-width interval and leaves a red mesh through its right boundary. Reading the mesh back with meshStops loses the blue stop entirely.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/meshPaint.ts
- size: design
- cause: endpoint discontinuities have no representation in the band conversion
- confidence: sure

## Mesh-to-stop conversion reverses a hard break on backward patch edges
- where: packages/renderer/src/meshPaint/meshPaint.ts:197 (meshStops)
- scenario: Two neighboring rectangular patches walk their top edges right to left. The left patch is solid red and the right patch is solid blue. At the shared x, the blue patch contributes corner 1 and the red patch contributes corner 0. The tie sort places blue before red, so converting to a ramp blends toward blue on the left and starts from red on the right instead of preserving a red-to-blue break.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/meshPaint.ts
- size: function
- cause: boundary-walk index used as horizontal side
- confidence: sure

## A group color matrix gives gaps between mesh patches a fill
- where: packages/renderer/src/meshPaint/meshShader.ts:56 (MESH_FRAG_SRC)
- scenario: A shape has a mesh fill with two disjoint opaque patches. A group color matrix with positive alpha bias makes the empty gap between the patches visible, because its transparent bake texels go through the matrix as straight transparent black. The same uncovered shape outside the bake rectangle stays transparent. The mesh should cover the patches in both cases. The WGSL draw has the same behavior.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts, packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: design
- cause: bake stores color alpha without separate patch coverage
- confidence: sure

## A patch assembled before its controls are present passes the evaluation API's type check
- where: packages/renderer/src/meshPaint/surface.ts:30 (MeshPatch)
- scenario: A consumer builds a patch from its four corner positions and four colors, intending to generate edge controls in a later editing step. The incomplete object already satisfies MeshPatch, so it can reach evalPatch or patchBounds, where required boundary points are undefined and evaluation throws. The patch type should require the Coons or tensor control net, with incomplete data validated before evaluation.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/surface.ts
- size: design
- cause: unbounded point array used for fixed-size control nets
- confidence: sure

## A paint kind with only one units converter typechecks and fails during registration
- where: packages/renderer/src/paintKindTypes.ts:100 (PaintDrawKind)
- scenario: A consumer implementing bounds-relative custom paint supplies toLocalUnits and omits toBoundsUnits. The public type accepts the declaration, but registerPaintDrawKind throws at runtime for that exact combination. The declared type should require both callbacks together, matching registration.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKindTypes.ts
- size: design
- cause: paired callbacks declared independently optional
- confidence: sure

## Files read

packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/surface.ts
packages/renderer/src/paintKindTypes.ts

<!-- done: 9 findings, files read: 7 -->
