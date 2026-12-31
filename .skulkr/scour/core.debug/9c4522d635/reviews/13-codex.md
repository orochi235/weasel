## Stacked panels reserve rows for the layer list without reserving its padding and gap
- where: packages/core/src/debug/overlayPanels.ts:168 (emitPanels)
- scenario: At 360 × 122 CSS pixels with FPS and layers enabled, a frame with enough rows and a sufficiently wide layer list stacks the panels. The frame capacity is seven rows. Reserving two rows leaves a five-row frame panel, but the layer list then has only 20 pixels below the gap, short of the 22 pixels needed for one row. The overlay hides the layer list although a four-row frame panel would leave room to show it.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: row reservation omits the second panel's padding and margin
- confidence: sure

## The frame panel clips its numeric values on narrow canvases
- where: packages/core/src/debug/overlayPanels.ts:120 (framePanelLines)
- scenario: Enable FPS on a 120 CSS pixel wide canvas with room vertically. The available width allows 13 characters, but even with a five-character label the rate and timing rows use 22 characters. The panel background extends past the canvas and the renderer cuts off the rate and timing values the label clipping was meant to preserve.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the minimum row width exceeds the canvas budget
- confidence: sure

## The layer-list overflow notice can erase the frame panel's own overflow notice
- where: packages/core/src/debug/overlayPanels.ts:174 (emitPanels)
- scenario: On a 360 × 94 CSS pixel canvas with FPS and layers stacked, a timed frame with two layer rows has six rows total, of which five fit. The fifth initially says two frame rows were omitted. With no height left for the layer list, the fallback replaces that row with a notice about the layer list alone, so the panel loses every indication that per-layer timings were also omitted.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: competing overflow notices share one slot
- confidence: sure

## Documented viewport recording calls lose the gesture's original viewport size
- where: packages/core/src/debug/createDebugSink.ts:99 (recordViewport)
- scenario: Follow the four-argument `recordViewport(kind, from, to, anchor?)` contract in the debug overlay guide. Record a pan sample at 800 × 600, resize to 1000 × 600 and paint, then record another sample from the same initial view. The new record uses 1000 × 600 and the outline grows mid-gesture. The guide promises to preserve the first size for the same starting view, but the sink requires a fifth argument identifying the gesture.
- evidence: read
- severity: low
- fix: docs/guide/content/reference/04-drawing/13-the-debug-overlay.md
- size: line
- cause: the guide omits the gesture identity required by the sink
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

<!-- done: 4 findings, files read: 12 -->
