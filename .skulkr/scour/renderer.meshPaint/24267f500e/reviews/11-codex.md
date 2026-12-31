## Non-drawing patches change the gradient produced by a kind switch
- where: packages/renderer/src/meshPaint/meshPaint.ts:181 (meshStops)
- scenario: Add a distant patch collapsed to a horizontal line to a red-to-blue mesh. The line passes isValidPatch and contributes x coordinates and colors to meshStops. Switching that mesh to a linear gradient compresses the red-to-blue transition and introduces the line's colors. The displayed mesh stays red-to-blue because meshBounds and bakeMesh skip the line. A distant patch with an unparseable color also affects the extracted ramp and can make that ramp throw when sampled.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts, packages/paint-kinds/src/meshKind.ts
- size: function
- cause: stop extraction uses structural validity in place of drawability
- confidence: sure

## A mesh-to-ramp switch brings occluded colors back
- where: packages/renderer/src/meshPaint/meshPaint.ts:191 (meshStops)
- scenario: Stack a flat opaque blue square patch over a flat opaque red patch with the same points. The mesh is solid blue. Switching to a linear gradient collects red and blue at both offsets in patch order. The last stop at 0 is blue and the first stop at 1 is red, giving a blue-to-red transition through the box instead of the blue across the mesh's top.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: corner collection ignores patch compositing order and occlusion
- confidence: sure

## Dragging an endpoint can split straight edges that share the same outline
- where: packages/renderer/src/meshPaint/handles.ts:97 (meshHandles)
- scenario: Two neighboring rectangles have the same straight shared edge. One stores controls at one-third and two-thirds of that edge, and the other stores them at one-quarter and three-quarters. Both outlines coincide when drawn. Drag their shared endpoint perpendicular to the seam in MeshHandles. The endpoint is welded, but each patch carries only its own near control, so the two curves diverge and leave a gap or overlap. The editor promises that dragging a shared handle keeps the seam together.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MeshEditor/MeshHandles.tsx
- size: design
- cause: handle welding assumes matching geometry uses identical cubic controls
- confidence: sure

## A clear neighboring patch can erase an opaque boundary texel
- where: packages/renderer/src/meshPaint/patchRaster.ts:51 (SplitTexels.paint)
- scenario: Bake adjacent straight bands at size 256 with an opaque red band on the left and a fully transparent band on the right, split at x = 1/3 of the bake box. The seam lands on column 85's texel centers. Red paints the left sides, then the clear patch writes the right sides and switches the displayed side to one with zero alpha. Reversing the patch order leaves red at the seam. With the identity color matrix, a zero-alpha layer should leave the existing paint unchanged. Bilinear sampling spreads the missing red into the opaque side.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selecting one displayed side based on patch order even when its alpha is zero
- confidence: sure

## A color list from a document can pass mesh validation and throw during drawing
- where: packages/renderer/src/meshPaint/surface.ts:72 (isValidPatch)
- scenario: Open a stored mesh with twelve valid points and four colors where one color is null. isValidPatch checks the color count and accepts the patch. meshBounds passes null to tryParseColor, which calls trim and throws during binding. The bad patch should be skipped so other patches can render, as they do when a corner contains an unreadable string.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: function
- cause: string color consumer relies on a geometry-and-count validator for document data
- confidence: sure

## Reflecting a bounds mesh can reuse an unreflected bake
- where: packages/renderer/src/meshPaint/meshPaint.ts:261 (ensureBake)
- scenario: Draw a bounds-relative red-to-blue mesh on a 100-pixel-wide shape, then resize through the opposite edge to width -100. The shape and path painters pass that signed pose to pathCommand and commandFill. toLocalUnits reflects the points, but both copies use the same source paint key and bake bucket. The shader samples the cached texels left-to-right through the new bounding box, so the reflected shape keeps the old color direction. With a cold cache it reflects the colors as expected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bake cache key omits the direction of the pose's axes
- confidence: sure

## Two shallow patches sharing a corner can double their opacity there
- where: packages/renderer/src/meshPaint/patchRaster.ts:177 (sidesCovered)
- scenario: Bake two half-alpha red parallelograms that meet along a shallow ray from the bake's lower-coordinate corner. In texel space the first lies between slopes 0 and 0.1 and the second between slopes 0.1 and 0.2. Both begin at the same texel center and neither wedge contains a SIDES direction. Both select the direction at slope 0.8391 as their nearest. SplitTexels composites them onto that same side, producing about 75% alpha at the corner even though the interiors do not overlap. The one-texel spike is absent when the two wedges are painted as one patch.
- evidence: read
- severity: low
- fix:
- size: design
- cause: disjoint thin wedges collide in the nearest-side fallback
- confidence: sure

## Files read

packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/patchRaster.ts
packages/renderer/src/meshPaint/surface.ts

<!-- done: 7 findings, files read: 7 -->
