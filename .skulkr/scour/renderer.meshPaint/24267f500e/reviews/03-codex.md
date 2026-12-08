## A shared edge tears when its two cubic controls coincide
- where: packages/renderer/src/meshPaint/handles.ts:69 (meshHandles)
- scenario: Two adjacent patches walk their shared edge in opposite directions, and both interior controls of that cubic sit at the same point. Moving one of those controls pairs the first control in each walk. Those are opposite controls of the shared cubic, so the patches get different curves and the seam opens.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: first coordinate match ignores shared-edge orientation
- confidence: sure

## A gradient with no stops becomes a visible mesh
- where: packages/renderer/src/meshPaint/meshPaint.ts:136 (meshFromStops)
- scenario: Switch a linear gradient whose stops array is empty to the mesh kind. The standard gradient sampler returns transparent black for the empty list, but the conversion seeds an opaque patch with varying corner colors.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty stop list takes the opaque seed path
- confidence: sure

## Stop-to-mesh conversion changes gradients that fade to transparency
- where: packages/renderer/src/meshPaint/meshPaint.ts:148 (meshFromStops)
- scenario: Convert a horizontal gradient from opaque red at 0 to transparent blue at 1. The ramp at the midpoint is half-alpha red. The mesh blends both RGB channels at equal weight and premultiplies afterward, producing half-alpha purple.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: function
- cause: mesh color interpolation ignores alpha when computing color weights
- confidence: sure

## Clamping stop positions changes the colors across the visible gradient
- where: packages/renderer/src/meshPaint/meshPaint.ts:138 (meshFromStops)
- scenario: Convert a horizontal gradient with red at -1 and blue at 1. The ordinary sampler is already halfway to blue at the left edge at t=0. The converted mesh moves the red stop to 0 and paints pure red there.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stops are clamped without sampling the new endpoints
- confidence: sure

## A hard stop at the right endpoint loses its final color
- where: packages/renderer/src/meshPaint/meshPaint.ts:148 (meshFromStops)
- scenario: Convert a gradient with red stops at 0 and 1 followed by a blue stop at 1. The ordinary ramp selects blue at 1, but the sole mesh band is red all the way to its right edge and the inverse stop conversion can no longer recover the blue stop.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/bake.ts
- size: design
- cause: dropping zero-width gaps also drops endpoint color information
- confidence: sure

## The mesh shader stretches paints whose coordinates span less than 0.0001
- where: packages/renderer/src/meshPaint/meshShader.ts:41 (MESH_FRAG_SRC)
- scenario: Draw a world-space patch 0.00001 units wide at a zoom where it spans many pixels. At its actual right edge the shader samples only 10% of the way across the bake. If the filled shape extends farther, the mesh color also leaks past the patch's bounds.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: line
- cause: minimum divisor changes the scale and coverage of valid mesh boxes
- confidence: sure

## A malformed patch can prevent valid patches in the same paint from drawing
- where: packages/renderer/src/meshPaint/surface.ts:47 (isValidPatch)
- scenario: A scene document has one patch with valid points and another with twelve points and four colors but a null point. The length check accepts both patches, and meshBounds dereferences that null while building the control net instead of skipping the broken patch. A patch whose whole coordinate axis is NaN can likewise spoil the union bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: patch validation checks list lengths but never checks point values
- confidence: sure

## The public patch bounds helper accepts subdivision counts that produce invalid bounds or hang
- where: packages/renderer/src/meshPaint/surface.ts:164 (patchBounds)
- scenario: Ask for a coarse bound of a valid patch with zero splits. No control net contributes and the function returns infinite coordinates and negative infinite dimensions. An infinite count, such as a requested resolution computed by dividing by a zero tolerance, never completes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked public subdivision count
- confidence: sure

## Distinct mesh handles merge as the paint moves far from the origin
- where: packages/renderer/src/meshPaint/handles.ts:50 (near)
- scenario: Two separate world-space patches have corners at (1000000000, 0) and (1000000001, 0). Although the corners are one full paint-space unit apart, the relative tolerance merges them. Dragging one patch also drags the other. Translating both patches close to the origin would keep the handles independent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coincidence tolerance scales with absolute position
- confidence: sure

## Editing an existing mesh paint can reuse stale baked pixels
- where: packages/renderer/src/meshPaint/meshPaint.ts:234 (ensureBake)
- scenario: A renderer client draws a world-space mesh, then assigns a different interpolation space to the same MeshGradientPaint object and renders again at the same zoom. The public field is writable, but the cache only keys on object identity and texture size, so the old color blend persists until eviction or a size change. Replacing an entry in the paint's mutable patches array has the same stale-cache path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache key assumes mutable paint content never changes
- confidence: sure

## SVG export can flatten a visible mesh to zero width
- where: packages/renderer/src/meshPaint/meshPaint.ts:320 (meshGradientXml)
- scenario: Export a zoomed-in world-space mesh whose patch spans x=0 to x=0.0000004. The six-place rounding writes every x as 0. Reimport yields a zero-width mesh for which meshBounds returns null.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed absolute precision discards valid mesh geometry
- confidence: sure

## Mesh XML can be malformed when a caller supplies an ID containing a quote or ampersand
- where: packages/renderer/src/meshPaint/meshPaint.ts:326 (meshGradientXml)
- scenario: Call the exported meshGradientXml helper with ID "A&B" while building SVG definitions. The helper emits the bare ampersand in the attribute, so the XML parser rejects the document. A stored color containing a double quote takes a second unescaped attribute path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: XML attribute values are interpolated without escaping
- confidence: sure

## Files read
packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/surface.ts

<!-- done: 12 findings, files read: 6 -->
