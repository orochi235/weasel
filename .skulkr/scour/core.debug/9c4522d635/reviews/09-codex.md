## The frame panel reports page-only draw costs as whole-canvas totals when a worker paints the scene
- where: packages/core/src/debug/frameStats.ts:14 (frameStatsOf)
- scenario: Enable FPS on a SceneCanvas whose worker paints the scene and whose page canvas paints the overlay. The worker stack adds only page runs to the timed array, so the frame panel shows their draw-call sum as the paint total and has no scene row. A costly scene can consequently look nearly free. The report needs to include worker costs or identify the numbers as page-only.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerStack.ts, packages/core/src/debug/overlayPanels.ts
- size: design
- cause: partial renderer statistics are presented as the canvas total
- confidence: sure

## Layer groups remove their member layers from the per-layer timing report
- where: packages/core/src/debug/frameStats.ts:19 (frameStatsOf)
- scenario: Add two nonempty layers to a compositing group and enable the FPS panel. The draw walk emits one span with the group ID and summed build time. The panel uses that span as its only row for the group, so neither layer's individually measured build cost is available even though the panel promises per-layer timing.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/render.ts, packages/core/src/debug/overlayPanels.ts
- size: design
- cause: compositing spans are used as the sole representation of layer costs
- confidence: sure

## Panels bury valid layer rows below the canvas when the layout stacks them
- where: packages/core/src/debug/overlayPanels.ts:143 (emitPanels)
- scenario: Enable FPS, layers, and viewport on a 300 by 280 canvas with eight listed layers and a long layer ID. With nine timed rows including the overlay, the frame panel has 13 rows and is 190 pixels tall. The layer list starts at y=206 because it cannot fit beside the frame panel. Its eight rows extend below the canvas and through the viewport readout at y=250, making several entries unreadable with no indication they are missing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: horizontal collision handling has no vertical budget
- confidence: sure

## Anisotropic zoom readouts lose the second axis on narrow canvases
- where: packages/core/src/debug/overlayPanels.ts:147 (emitPanels)
- scenario: On a 300-pixel-wide canvas with nonuniform zoom, use the viewport zoom action with viewport debugging on. emitViewport produces a roughly 50-character line with separate x and y ratios, but the panel fits about 41 monospace characters. Its only row is drawn at full width, so the y-axis values are cut off even though another row could show them.
- evidence: read
- severity: low
- fix: packages/core/src/debug/createDebugOverlayLayer.ts
- size: function
- cause: an unwrapped axis readout is drawn without a width budget
- confidence: sure

## Truncating a layer ID can emit half an emoji
- where: packages/core/src/debug/overlayPanels.ts:54 (clip)
- scenario: A custom layer has an emoji in its ID, and the canvas is resized until the last kept position falls between the emoji's two UTF-16 code units. The tail ellipsis is preceded by a lone surrogate, which can display as a replacement glyph. The row should clip at a character boundary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clipping slices at an arbitrary UTF-16 offset
- confidence: sure

## Rounded hit paths are distorted under nonuniform zoom
- where: packages/core/src/debug/createDebugOverlayLayer.ts:190 (emitHitboxes)
- scenario: A custom action reports a rounded polygon path through the documented debug dep. Under a view scaled twice as far along x as along y, the overlay transforms the vertices but rescales the corner radii by the geometric mean. The drawn corners differ from the projected hit region, which has stretched corner curves.
- evidence: read
- severity: low
- fix:
- size: line
- cause: transformPath is called without expanding corner geometry
- confidence: sure

## The viewport overlay stays one action behind on synchronous canvases
- where: packages/core/src/debug/createDebugOverlayLayer.ts:51 (createDebugOverlayLayer)
- scenario: Set syncPaint and debug.viewport on a visible uncontrolled canvas, then perform one wheel pan. viewportWheelPan sets the view first, which paints synchronously with the previous viewport record. The action then records the new pan, but the layer subscription only holds the font and the record triggers no repaint. On an idle canvas the readout stays blank or shows the preceding pan until another paint happens.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/createDebugSink.ts, packages/core/src/debug/useDebugSink.ts
- size: design
- cause: viewport updates published after a synchronous paint do not invalidate the overlay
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

<!-- done: 7 findings, files read: 12 -->
