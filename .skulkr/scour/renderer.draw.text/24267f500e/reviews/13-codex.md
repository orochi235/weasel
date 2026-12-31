## Offscreen tile bakes keep text layers marked as visible in the next color frame
- where: packages/renderer/src/draw/textLayer.ts:109 (TextLayers.layerFor)
- scenario: A color frame draws a text layer. Before the next color frame, bake a tile using that same texts array, then render the tile without drawing the text layer directly. The bake updates the existing layer's touched serial and endBake only drops newly built layers. endFrame then records the layer as drawn by the color frame. Repeated bakes can keep the instance buffers live after the layer leaves the color command stream, and subsequent ID frames also preserve that false color membership.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/textLayer.ts
- size: line
- cause: bake and frame share a touch serial
- confidence: sure

## A failed text layer build can orphan its already-uploaded spans
- where: packages/renderer/src/draw/textLayer.ts:191 (TextLayers.build)
- scenario: With an instanced layer spanning more than one draw, a WebGL allocation failure after the first span uploads throws from build before layerFor inserts the layer in its map. The renderer's frame cleanup and TextLayers.dispose cannot find the earlier buffers or geometries. A failure creating a span's vertex array also leaves that span's newly allocated instance buffer outside the map.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/textLayer.ts
- size: function
- cause: resources acquired before the owning layer is published, with no rollback
- confidence: sure

## The triangle cut can expose seams inside an aligned stroke
- where: packages/renderer/src/draw/triangleCut.ts:69 (keepInside)
- scenario: Draw an inner stroke on a concave polygon where a fill triangulation diagonal crosses the ribbon, then pan or zoom so that diagonal crosses device samples. Each fill triangle clips the ribbon independently and rounds intermediate intersections to Float32. On the shared diagonal, one side can intersect an original ribbon edge while the other intersects an already shortened, rounded copy of it. The two emitted boundaries can straddle a sample and leave a pinhole or give it two translucent stroke contributions. A triangulation diagonal should have no effect on stroke coverage.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/triangleCut.ts
- size: design
- cause: independently rounded intersections on a shared internal edge
- confidence: likely

## A failed vertex-color geometry allocation leaks its color buffer
- where: packages/renderer/src/draw/vertexColors.ts:72 (withVertexColors)
- scenario: Draw a vertex-colored path large enough to take its own draw. If WebGL creates the color buffer but fails to allocate the vertex array, createGeometry throws before withVertexColors returns. The callers never receive a handle to release, and the frame's transient mesh cleanup owns the original mesh buffers only.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/vertexColors.ts
- size: function
- cause: color buffer ownership starts after a second fallible allocation
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/uploadTexture.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 4 findings, files read: 6 -->
