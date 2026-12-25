## The worker view shorthand supplies a boolean where a worker factory is required
- where: packages/core/src/barrel/viewport.ts:128 (SceneViewCanvas)
- scenario: A caller copies `<SceneViewCanvas worker>` with valid scene and view props → JSX passes `true`, which fails type checking because `WorkerPaintedView.worker` requires `() => Worker`. The example should pass a factory as in the render-worker README.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: JSX prop shorthand used for a callback prop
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
<!-- done: 1 findings, files read: 15 -->
