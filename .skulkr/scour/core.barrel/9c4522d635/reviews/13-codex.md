## Following the world-layer wrapper guidance applies the camera twice
- where: packages/core/src/barrel/renderer.ts:46 (viewToMat3)
- scenario: A custom RenderLayer with space set to 'world' follows the barrel guidance and returns a group transformed by viewToMat3(view). drawLayerOnce adds the same transform around the result. With a 2× camera zoom the layer paints at 4× while scene geometry paints at 2×. The layer should return world-space commands and let the layer renderer apply the camera once.
- evidence: read
- severity: medium
- size: line
- cause: documentation assigns camera wrapping to the draw callback
- confidence: sure

## The outline fallback guidance promises SDF rendering for strokes
- where: packages/core/src/barrel/renderer.ts:86 (registerFontOutlines)
- scenario: A caller uses a stroked text run with a baked atlas and relies on the documented SDF fallback when Local Font Access is unavailable. The fill can use the atlas, but the stroke disappears because only outline groups draw glyph strokes. With an available outline face the stroke can also select outlines below the stated screen-size threshold, as covered by paintRuns.outlineTier.test.ts.
- evidence: read
- severity: low
- size: line
- cause: outline documentation omits the stroke exception
- confidence: sure

## The detached scene-view guidance describes a GL context for WebGPU views
- where: packages/core/src/barrel/viewport.ts:124 (SceneViewCanvas)
- scenario: A host mounts SceneViewCanvas with backend="webgpu" on a supported device and follows the barrel's description when choosing a readback path. The page renderer uses a WebGPU context on that surface, so acquiring a WebGL2 context from the canvasRef fails. The detached view owns a surface and its renderer's context, whose API depends on the backend.
- evidence: read
- severity: low
- fix: docs/guide/content/reference/04-drawing/03-canvases.md
- size: line
- cause: documentation assumes the default backend
- confidence: sure

## Files read

packages/core/src/barrel/canvas.ts
packages/core/src/barrel/chrome.ts
packages/core/src/barrel/editingSeams.ts
packages/core/src/barrel/icons.ts
packages/core/src/barrel/input.ts
packages/core/src/barrel/interactions.ts
packages/core/src/barrel/outlines.ts
packages/core/src/barrel/paint.ts
packages/core/src/barrel/paths.ts
packages/core/src/barrel/persistence.ts
packages/core/src/barrel/renderer.ts
packages/core/src/barrel/routing.ts
packages/core/src/barrel/scene.ts
packages/core/src/barrel/snap.ts
packages/core/src/barrel/viewport.ts

<!-- done: 3 findings, files read: 15 -->
