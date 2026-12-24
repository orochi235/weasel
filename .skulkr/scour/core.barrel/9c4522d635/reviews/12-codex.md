## The worker-view example supplies a boolean where a worker factory is required
- where: packages/core/src/barrel/viewport.ts:128 (SceneViewCanvas)
- scenario: Copy the documented `<SceneViewCanvas worker>` shorthand into an otherwise valid scene view → JSX passes `true`, which fails the `WorkerPaintedView.worker` type. Show `worker={createWorker}` with a factory returning a Worker.
- evidence: read
- severity: low
- fix: packages/core/src/barrel/viewport.ts
- size: line
- cause: JSX shorthand used for a callback prop
- confidence: sure

## The local-font documentation implies a call can safely fall back on unsupported browsers
- where: packages/core/src/barrel/renderer.ts:93 (enableLocalFontOutlines)
- scenario: A font picker calls `await enableLocalFontOutlines()` on a button press in a browser that lacks `queryLocalFonts`, relying on the documented SDF fallback → the promise rejects and the picker skips the rest of its handler. Document the rejection and show guarding the call with the exported `canQueryLocalFonts()` helper.
- evidence: read
- severity: low
- fix: packages/core/src/barrel/renderer.ts
- size: line
- cause: the comment describes rendering fallback without the API's failure behavior
- confidence: sure

## The overlay export describes a screen-space brush radius as world geometry
- where: packages/core/src/barrel/canvas.ts:152 (resolveOverlays)
- scenario: A custom renderer follows the comment and projects every overlay dimension through its camera. The Sand tool returns a brush with `radiusPx`; at 2× zoom, a 12 px radius then paints as 24 px. The overlay points are world coordinates and the brush radius is already in screen pixels.
- evidence: read
- severity: low
- fix: packages/core/src/barrel/canvas.ts
- size: line
- cause: the export comment omits the brush radius's coordinate space
- confidence: sure

## The font export incorrectly promises that an atlas always takes priority
- where: packages/core/src/barrel/renderer.ts:73 (registerCanvasFont)
- scenario: Register an italic atlas for a family, explicitly enroll that same installed family with `registerCanvasFont`, and draw normal text in it. The italic-only atlas is a far match, so font resolution tries the explicitly enrolled canvas face first. The comment promises atlas priority even for this case.
- evidence: read
- severity: low
- fix: packages/core/src/barrel/renderer.ts
- size: line
- cause: the comment omits the ordering for distant atlas variants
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
<!-- done: 4 findings, files read: 15 -->
