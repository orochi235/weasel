## Coincident tensor interiors become one draggable handle
- where: packages/renderer/src/meshPaint/handles.ts:97 (meshHandles)
- scenario: Overlay two tensor patches with different boundaries and an interior control at the same point. This is valid layered mesh geometry. The editor lists one handle for the two interior controls and dragging it reshapes both surfaces, although an interior control belongs only to its own patch and cannot form a seam.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: coincidence-based seam merging includes interior controls
- confidence: sure

## A control can link two distinct cubic edges
- where: packages/renderer/src/meshPaint/handles.ts:97 (meshHandles)
- scenario: Two patches meet at the same pair of corners and have the same first cubic control from one corner, but one edge's other control bows away to leave a visible gap. The editor links the shared-position control and drags both boundaries, even though the two cubics are distinct and the documented edge-copy rule calls for separate controls.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edge identity checks only three of the four cubic points
- confidence: sure

## A retained corner handle throws after its patch is removed
- where: packages/renderer/src/meshPaint/handles.ts:145 (moveMeshHandle)
- scenario: Keep a corner handle during an edit, replace the mesh with one whose patch list no longer contains that patch, then pass the retained handle and current mesh to the move helper. The corner path dereferences the missing patch before the guarded write pass. A control handle in the same situation safely writes nothing, and meshHandlePoints explicitly handles missing patches.
- evidence: read
- severity: low
- fix:
- size: function
- cause: corner offset reads stale refs before validating them
- confidence: sure

## A stop conversion drops the requested interpolation space
- where: packages/renderer/src/meshPaint/meshPaint.ts:170 (meshFromStops)
- scenario: Call the exported meshFromStops with opaque red and blue at 0 and 1 and space 'oklab'. The result has no interpolate field, so ensureBake uses RGB throughout the band. The midpoint should use the requested OKLab blend. The registry's withPaintKind wrapper supplies the missing field separately, so direct callers and that wrapper disagree.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: interpolation space used for edge sampling only
- confidence: sure

## Mirroring a mesh reverses the extracted hard-stop colors
- where: packages/renderer/src/meshPaint/meshPaint.ts:198 (meshStops)
- scenario: Make a red-left blue-right mesh with a hard break at 0.5, then mirror its points with x = 1 - x and extract the stops to switch to a linear gradient. The mesh is now blue on the left and red on the right, but the seam sort still puts the red corner first because it uses the patch walk index. The extracted ramp therefore blends toward red before the seam and starts from blue after it, instead of retaining the mirrored hard break.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: boundary walk order is treated as horizontal order
- confidence: sure

## A group color matrix paints gaps between mesh patches
- where: packages/renderer/src/meshPaint/meshShader.ts:56 (MESH_FRAG_SRC)
- scenario: Paint a shape with two separated opaque patches and apply a group color matrix with a positive alpha bias. The gap inside the bake box samples transparent black and the matrix gives it positive alpha, while points outside the box stay transparent. The gap should remain uncovered. Coverage needs to distinguish an unpainted texel from a deliberately transparent patch color, which the matrix may legitimately change.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts, packages/renderer/src/meshPaint/meshPaint.ts, packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: design
- cause: bake coverage is discarded before color mapping
- confidence: sure

## A one-way unit converter typechecks and then fails registration
- where: packages/renderer/src/paintKindTypes.ts:100 (PaintDrawKind)
- scenario: A custom paint author supplies id and toLocalUnits and omits toBoundsUnits. The object typechecks as PaintDrawKind, then registerPaintDrawKind rejects it because conversion slots must come in a pair. The public type should require both converters or neither.
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKindEntry.ts
- size: design
- cause: paired slots are independently optional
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
