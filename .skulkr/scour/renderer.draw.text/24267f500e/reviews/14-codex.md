## Text stroke accepts marker options that outline rendering discards
- where: packages/renderer/src/draw/text.ts:109 (drawTextOutlineGroup)
- scenario: Set a text run's stroke to a white outline with a `markerMid: { key: 'dot', size: 3 }` and draw an outlined capital A. The run accepts the same `Stroke` that puts dots on the authored corners of a path, but the glyph tessellation strips every marker option. If glyph outlines intentionally have no marker heads, the text stroke type should reject those options.
- evidence: read
- severity: low
- fix: packages/text/src/runs.ts, packages/text/src/textStyle.ts, packages/renderer/src/cache/outlineStrokeMeshCache.ts
- size: design
- cause: text reuses the path stroke type
- confidence: sure

## An interrupted text-layer upload strands previously allocated GPU resources
- where: packages/renderer/src/draw/textLayer.ts:193 (build), packages/renderer/src/draw/textLayer.ts:248 (upload)
- scenario: Render a long layer split into multiple spans, such as a log whose text positions cross the span reach. If the device fails to allocate a later span's buffer or geometry, WebGL throws. The earlier spans are owned only by the local layer, which never reaches the cache, so frame cleanup and disposal cannot free them. If geometry creation throws, the latest instance buffer is lost too.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/textLayer.ts
- size: function
- cause: partial span uploads have no rollback
- confidence: sure

## Baking a tile counts as drawing a cached text layer in the next frame
- where: packages/renderer/src/draw/textLayer.ts:110 (layerFor)
- scenario: Render a text layer, bake a retained tile using the same immutable texts array between frames, then render a frame without the layer. The bake updates the layer's frame serial without adding it to the bake's cleanup set because it already existed. The following frame then retains its instance buffers and records it as drawn in the last color frame. Subsequent ID frames continue to keep a layer the last color frame did not draw.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/textLayer.ts
- size: line
- cause: tile bakes overwrite frame-use tracking
- confidence: sure

## Adding anchor colors makes an outer stroke disappear on a glyph with no fill area
- where: packages/renderer/src/draw/text.ts:130 (drawAlignedGlyphStroke)
- scenario: Register an outline face whose symbol is a single open segment, such as `M0 0 L1 0`, and draw it with an outer stroke. The segment has a stroke ribbon and an empty fill, so its entire ribbon lies outside the fill. Adding valid per-anchor RGBA colors switches to the stencil path, which skips the ribbon completely when the empty fill produces no mesh.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/text.ts
- size: function
- cause: the stencil path requires a nonempty fill for both alignments
- confidence: sure

## Unspecified anchor colors on a gradient stroke turn white instead of showing the gradient
- where: packages/renderer/src/draw/vertexColors.ts:133 (vertexColorBase), packages/renderer/src/draw/vertexColors.ts:41 (expandAnchorColors)
- scenario: Fill an outlined text run's stroke with a red-to-blue gradient and give anchor colors for a glyph with fewer anchors than another glyph in the same run. Stroke.vertexColors explicitly allows the second glyph to run past the array and promises the plain stroke paint there. The renderer replaces the gradient with a solid white base and substitutes white for both missing anchor colors, producing a white stretch of ribbon.
- evidence: read
- severity: medium
- fix: packages/paint/src/paint.ts, packages/renderer/src/draw/pathPaint.ts, packages/renderer/src/shaders/pathFill.ts
- size: design
- cause: missing-anchor fallback assumes the paint is a solid color
- confidence: sure

## Failing to create vertex-color geometry leaks its color buffer
- where: packages/renderer/src/draw/vertexColors.ts:73 (withVertexColors)
- scenario: Draw a valid colored aligned stroke. The device successfully creates its per-draw vertex color buffer, then WebGL's vertex-array allocation returns null and createGeometry throws. The call never returns a handle to releaseVertexColors, and the new buffer is outside the mesh cache's transient cleanup.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/vertexColors.ts
- size: function
- cause: the new buffer has no owner if geometry allocation fails
- confidence: sure

## Files read

packages/renderer/src/draw/text.ts
packages/renderer/src/draw/textLayer.ts
packages/renderer/src/draw/triangleCut.ts
packages/renderer/src/draw/uniforms.ts
packages/renderer/src/draw/uploadTexture.ts
packages/renderer/src/draw/vertexColors.ts

<!-- done: 6 findings, files read: 6 -->
