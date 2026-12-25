## The root barrel describes SceneViewCanvas as pointer-inert
- where: packages/core/src/barrel/viewport.ts:124 (SceneViewCanvas)
- scenario: A consumer layers a read-only SceneViewCanvas over an interactive canvas and relies on the barrel's pointer-inert description. The foreground canvas is a pointer target even with input omitted, so a press over it goes to the foreground element and misses the interactive canvas. SurfaceCanvas uses the input prop to set touch-action only. Document that the view has no built-in dispatcher and that a pass-through overlay needs pointer-events: none.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneViewCanvas.tsx
- size: line
- cause: the description conflates the absence of input handlers with pointer pass-through
- confidence: sure

## The font tier description omits when outlines render below the size threshold
- where: packages/core/src/barrel/renderer.ts:86 (registerFontOutlines)
- scenario: Register an atlas and outlines for Inter and draw a stroked label below OUTLINE_MIN_SCREEN_PX. The barrel describes outlines as a size-triggered upgrade, but the renderer uses outline geometry below the threshold to draw that stroke. An outline-only face also draws below the threshold. The public description should include both cases so callers can predict which registrations and styles use outline geometry.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the tier description covers only size-based promotion
- confidence: sure

## The CSS font helper promises a matching face for atlas-only registrations
- where: packages/core/src/barrel/renderer.ts:82 (cssFontFamily)
- scenario: Register an MSDF atlas as shown in the core README, with a family the browser does not have installed, and apply cssFontFamily to a DOM overlay to match canvas text. With no registered outline font file, the helper returns the family name alone and the browser uses a fallback face. The barrel should state that an atlas registration alone cannot supply a matching DOM face and that the corresponding font file needs to be registered.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the description omits the font file prerequisite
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
