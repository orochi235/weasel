## The public stop-to-mesh conversion drops the requested blend space
- where: packages/renderer/src/meshPaint/meshPaint.ts:170 (meshFromStops)
- scenario: Build a mesh from black at 0 and white at 1 with space set to oklab, then draw the returned paint. Its blend is RGB because it has no interpolate field and ensureBake defaults to rgb. The black-to-white midpoint should use OKLab as requested.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: interpolation used for clipping only
- confidence: sure

## A corner handle throws after its patch is removed
- where: packages/renderer/src/meshPaint/handles.ts:145 (moveMeshHandle)
- scenario: Keep a corner handle returned for the last patch of a two-band mesh, replace the paint with a one-band mesh, then apply the retained handle. The corner path dereferences patches[1].points and throws. A reference whose patch has disappeared should be skipped, as it already is when placing a control handle.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: retained corner references are dereferenced without checking the current topology
- confidence: sure

## Distinct curves can share an edge-control handle
- where: packages/renderer/src/meshPaint/handles.ts:97 (meshHandles)
- scenario: Give two neighboring patches edges with the same two corners and the same control near the first corner, but bow one edge away using a different control near the second corner. Dragging the shared-looking control changes both curves because the match checks only that control and the endpoints. The editor should expose separate handles for the controls of the two distinct edges.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: matching a control does not verify the entire edge
- confidence: sure

## Reversed boundary walks can turn a hard stop into two ramps
- where: packages/renderer/src/meshPaint/meshPaint.ts:198 (meshStops)
- scenario: Put a solid red left band and solid blue right band at a shared x of 0.5. Walk the right patch from its top-right corner toward its top-left corner and store it first. Both seam endpoints are corner 1 and sort with the same side. The blue stop goes before red, so the returned ramp blends red to blue before the seam and red to blue after it. The spatially left band's red should precede the right band's blue at the seam regardless of the walk direction.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: corner walk order determines seam endpoint order
- confidence: sure

## A group alpha bias paints the empty area between mesh patches
- where: packages/renderer/src/meshPaint/meshShader.ts:56 (MESH_FRAG_SRC)
- scenario: Paint a shape with two separated opaque patches and apply a group color matrix that adds 0.5 to alpha. Untouched bake texels between the patches enter the matrix as transparent black and become visible, while similarly uncovered fragments outside the bake box stay transparent. The gap should stay empty because no patch covers it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts, packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: design
- cause: the bake does not distinguish patch coverage from color alpha
- confidence: sure

## The draw-kind type accepts a unit conversion that registration rejects
- where: packages/renderer/src/paintKindTypes.ts:120 (PaintDrawKind)
- scenario: Declare a custom draw kind with id and toLocalUnits only and pass it to registerPaintDrawKind. It typechecks because both conversion methods are independently optional, then registration throws for the missing inverse. The type should require both methods whenever either is supplied.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: independently optional fields encode a paired contract
- confidence: sure

## Files read

packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/surface.ts
packages/renderer/src/paintKindTypes.ts

<!-- done: 6 findings, files read: 7 -->
