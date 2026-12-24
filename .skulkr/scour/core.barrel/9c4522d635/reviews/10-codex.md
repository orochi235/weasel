## The font-family guidance can select a different face for DOM text and canvas text
- where: packages/core/src/barrel/renderer.ts:82 (cssFamilyName)
- scenario: A caller registers a baked atlas and its matching outline file, then uses the documented CSS helper group to style a DOM text editor. Calling `cssFamilyName(family)` returns the original CSS family name, so the browser can choose an installed version or a fallback face. The editor needs `cssFontFamily(family, weight, style)` to use the private face loaded from the outline registration.
- evidence: read
- severity: low
- size: line
- cause: one comment assigns the registry-backed behavior to three different helpers
- confidence: sure

## Ingestion configuration alone leaves external arrivals unrouted
- where: packages/core/src/barrel/canvas.ts:169 (registerContentHandler)
- scenario: An app passes `ingestion={{ handlers: [customHandler] }}` to a bare `SceneCanvas` and feeds a file to its ref's `ingest` method. The barrel describes the prop as the way a canvas routes arrivals and mentions the ingest preset as the source of kit handlers. With no preset registering the ingest action, the method returns false and the custom handler never sees the file. The guidance should state that the action is required for custom handlers too.
- evidence: read
- severity: low
- size: line
- cause: ingestion description omits the action prerequisite
- confidence: sure

## Detached view documentation omits the pointer input mode
- where: packages/core/src/barrel/viewport.ts:124 (SceneViewCanvas)
- scenario: A host builds a draggable minimap with `SceneViewCanvas input` and installs its own pointer handling through `canvasRef`. The barrel calls the component pointer-inert, while the supported `input` prop adds `data-wzl-input` and suppresses browser touch panning and zooming on that surface. The public guidance should describe this mode for hosts that own the gestures.
- evidence: read
- severity: low
- size: line
- cause: passive-view description omits opt-in touch input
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
