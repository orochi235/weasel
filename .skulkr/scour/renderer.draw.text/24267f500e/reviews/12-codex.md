## A failed text-layer upload strands instance buffers and completed spans
- where: packages/renderer/src/draw/textLayer.ts:191 (TextLayers.build), packages/renderer/src/draw/textLayer.ts:249 (TextLayers.upload)
- scenario: Render an immutable layer spanning several font atlases. WebGL can create the first span and the next span's vertex buffer, then refuse the second VAO allocation. The throw leaves both the new buffer and the first span outside the layer map, so neither retry nor renderer disposal can release them. An aborted build should release its partial allocations.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: GPU resources acquired before ownership is registered, without rollback
- confidence: sure

## A tile bake changes which text layers survive frame eviction
- where: packages/renderer/src/draw/textLayer.ts:109 (TextLayers.layerFor)
- scenario: Render a text layer, bake a tile containing that same immutable layer between frames, then render a color frame omitting the layer. The bake reuses the existing upload and stamps it with the upcoming frame serial. Its entry survives the empty color frame and is added to the last color frame's membership, so subsequent ID-only frames can keep it alive even when they never draw it. The upload should be freed when the color frame omits it.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: line
- cause: offscreen bake reuse updates the frame's usage stamp
- confidence: sure

## A failed vertex-color geometry upload strands its color buffer
- where: packages/renderer/src/draw/vertexColors.ts:73 (withVertexColors)
- scenario: Draw a vertex-colored mesh on its own, as an aligned colored stroke does. If WebGL creates the color buffer and then returns null from createVertexArray, createGeometry throws before the caller receives the release handle. The color buffer is outside the mesh cache and should be deleted on that failure path.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: missing rollback between color buffer and geometry allocations
- confidence: sure

## Text strokes accept marker options that glyph rendering drops
- where: packages/renderer/src/draw/text.ts:109 (drawTextOutlineGroup)
- scenario: Give a run in an outline face a painted stroke with `markerMid: 'dot'`. The layout-and-paint guide explicitly describes how markers on text strokes affect glyph grouping. The renderer routes the stroke through outline meshes whose builder clears all three marker fields, and the aligned colored branch also draws only the ribbon. The marker option should affect painting or be excluded from the text stroke API.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/outlineStrokeMeshCache.ts, packages/text/src/layout/inkBox.ts, docs/guide/content/reference/07-text/02-layout-and-paint.md
- size: design
- cause: text exposes path marker fields without a glyph marker draw
- confidence: sure

## A disabled stroke sends the entire text layer through per-command rendering
- where: packages/renderer/src/draw/textLayer.ts:196 (TextLayers.build)
- scenario: Keep a large solid atlas-text layer on screen while a label's outline width is set to zero to disable its stroke. The run's stroke object survives, so the layer permanently falls back and stages every glyph every frame. The normal text painter sees no stroke ink at width zero and emits only the original atlas fill, which the layer can instance.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: line
- cause: fallback checks for a stroke object instead of a painted outline stroke
- confidence: sure

## A single-atlas text span can exceed WebGPU's buffer limit
- where: packages/renderer/src/draw/textLayer.ts:247 (TextLayers.upload)
- scenario: Put 3.4 million drawable glyphs from one atlas in an immutable log layer, wrapped into lines within 65,536 units of its first command. A span closes on an atlas-slot or origin change only. At 80 bytes per instance this requests 272,000,000 bytes for one vertex buffer, which exceeds a device with a 256 MiB limit. The layer needs bounded spans so that it can draw valid instance buffers on that device.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: function
- cause: span splitting ignores instance buffer byte size
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/uploadTexture.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 6 findings, files read: 6 -->
