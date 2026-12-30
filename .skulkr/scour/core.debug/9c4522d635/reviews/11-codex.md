## Rounded hitbox paths change shape under non-uniform zoom
- where: packages/core/src/debug/createDebugOverlayLayer.ts:190 (emitHitboxes)
- scenario: A custom hit-test action records its rounded polygon path through the documented debug sink and the canvas zoom is 2× horizontally and 1× vertically. The overlay transforms the vertices but scales the unresolved radii by the geometric mean, so its corners diverge from the screen projection of the path the action tests.
- evidence: read
- severity: low
- fix:
- size: line
- cause: affine path projection leaves corner specs unresolved
- confidence: sure

## The viewport readout covers the layer list on short canvases
- where: packages/core/src/debug/overlayPanels.ts:142 (emitPanels)
- scenario: At 240×180 with frame stats for six layers, the frame panel ends at y=142 and a long layer list starts at y=150 below it. A pan readout starts at y=150 as well and is painted over the first layer row. The layout needs to account for the viewport panel's occupied space.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layer-list placement ignores the bottom panel
- confidence: sure

## Panel trimming can split emoji in layer IDs
- where: packages/core/src/debug/overlayPanels.ts:54 (clip)
- scenario: A custom layer ID contains an emoji where the frame or layer panel truncates it. If the cut falls between the emoji's UTF-16 surrogates, the command contains an isolated surrogate and can show a replacement glyph before the ellipsis. The clip should keep only complete characters.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clipping by UTF-16 code-unit index
- confidence: sure

## The viewport panel cuts off the Y zoom on narrow canvases
- where: packages/core/src/debug/overlayPanels.ts:147 (emitPanels)
- scenario: On a 300 CSS-pixel-wide canvas, zoom from (1, 2) to (2, 4). The single readout line carries both axes and is over 50 monospace characters, but the canvas fits about 41 within the panel margins. The right edge cuts off the Y values. The panel needs to fit both axis readouts within the available width, for example by placing them on separate rows.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/createDebugOverlayLayer.ts
- size: function
- cause: viewport readout has a fixed single-row layout
- confidence: sure

## The FPS panel reports page draws as the whole paint when a worker renders the scene
- where: packages/core/src/debug/useDebugSink.ts:113 (beginDebugFrame)
- scenario: Enable fps on a SceneCanvas using a render worker for its scene layer. The page renderer reports its spans, and paintWorkerRun only submits the worker's frame. The FPS panel shows a whole-paint draw count and CPU time derived from the page alone and has no scene-layer timing, even while the worker draws the scene. The total needs worker measurements or a visible indication of its page-only scope.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useCanvasPaint.ts, packages/core/src/canvas/renderWorker/workerStack.ts, packages/core/src/debug/types.ts, packages/core/src/debug/overlayPanels.ts
- size: design
- cause: frame statistics have no way to represent a partially measured paint
- confidence: sure

## Files read

packages/core/src/debug/createDebugOverlayLayer.ts
packages/core/src/debug/createDebugSink.ts
packages/core/src/debug/defaultTheme.ts
packages/core/src/debug/features.ts
packages/core/src/debug/flag.ts
packages/core/src/debug/frameStats.ts
packages/core/src/debug/index.ts
packages/core/src/debug/overlayPanels.ts
packages/core/src/debug/override.ts
packages/core/src/debug/parseDebugFlags.ts
packages/core/src/debug/types.ts
packages/core/src/debug/useDebugSink.ts

<!-- done: 5 findings, files read: 12 -->
