## Path hitboxes redraw rounded corners with the wrong shape under nonuniform zoom
- where: packages/core/src/debug/createDebugOverlayLayer.ts:190 (emitHitboxes)
- scenario: A custom hit tester records the rounded polygon path it tests, then the canvas draws at x-scale 2 and y-scale 1. The hit region's corner must stretch twice as far horizontally as vertically. The overlay calls transformPath without expandCorners, so it redraws the corner from a circular radius scaled by the geometric mean and shows the wrong hit boundary.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: corner specs are retained through nonuniform projection
- confidence: sure

## The viewport panel cuts off the Y zoom readout on narrow canvases
- where: packages/core/src/debug/overlayPanels.ts:147 (emitPanels)
- scenario: On a 240 px canvas, enable viewport debugging and zoom from scale (1, 2) to (2, 4). The two-axis readout is emitted as one line wider than the canvas, leaving the Y scale values off-screen. The layout needs to fit both axes, for example by giving each axis its own row.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/createDebugOverlayLayer.ts
- size: function
- cause: the viewport panel receives an unconstrained single row
- confidence: sure

## Stacking the layer list below the frame panel can hide layer rows
- where: packages/core/src/debug/overlayPanels.ts:143 (emitPanels)
- scenario: Enable fps, layers and viewport on a 240 × 300 canvas with ten layers and a populated frame sample. With full-width layer rows the list goes below the frame panel. Even with only ten timed rows, the list begins at y=220 and ends at y=368. It intersects the viewport readout at y=270 and several entries are outside the canvas. Reserve room for the readout and make omitted rows visible as an explicit truncation or through an alternative layout.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: panel positioning considers width and ignores the available height
- confidence: sure

## A clipped layer ID can contain half an emoji
- where: packages/core/src/debug/overlayPanels.ts:54 (clip)
- scenario: At 240 px the layer list keeps 31 UTF-16 code units before its ellipsis. The first layer ID begins with 26 ASCII letters followed by an emoji and a descriptive suffix. After the four-character index prefix, clipping keeps only the emoji's high surrogate, producing malformed text. Clip at a character boundary so the rendered row retains intact characters.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: truncation uses a raw UTF-16 offset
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
