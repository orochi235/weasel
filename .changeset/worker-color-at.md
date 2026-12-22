---
'@weasel-js/core': minor
---

The eyedropper picks the color a render worker's own `drawOne` paints.

Under `<SceneCanvas worker>` the `colorAt` dep answers with a promise, as its type has always allowed. `ref.worker.colorAt({ x, y })` asks the same of a `<SceneCanvas>` or `<SceneViewCanvas>` directly, and `SceneRenderWorker` has `sampleColor`. Layers given as `sampleLayers` are still drawn by the page.

<!-- entry: fix api -->
