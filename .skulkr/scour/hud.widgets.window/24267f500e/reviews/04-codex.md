## Round windows ignore the requested minimum height
- where: packages/hud/src/widgets/window/windowLayout.ts:40 (windowLayoutFor)
- scenario: A round inspector configured with minWidth 80 and minHeight 160 can be created, set, or dragged to 100×100. Its square side should satisfy both declared minima.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: round minimum derived from width alone
- confidence: sure

## The close target overlaps the north resize zone
- where: packages/hud/src/widgets/window/zones.ts:55 (closeBoxOf)
- scenario: With default metrics, the box starts at y+5, the top stroke endpoint is y+8, and the actual north resize band ends at y+6. A press at y+5 inside the declared close box starts resize instead of close. Increasing edge to 10 to make grabbing easier also puts the visible upper stroke in the resize band.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/window/windowFrame.ts
- size: function
- cause: close centered across the resize band
- confidence: sure

## Host clamping separates a window's content from its frame for a draw
- where: packages/hud/src/widgets/window/window.ts:177 (createWindow.draw)
- scenario: Attach a 200 px window at x=700 to an 800 px canvas. The first HUD content pass paints and clips at the original x, then frame drawing clamps the window to x=600. The frame and content should use the same bounds in that draw. A host shrink repeats the mismatch.
- evidence: read
- severity: medium
- fix: packages/hud/src/layerDraw.ts
- size: design
- cause: bounds mutation after the content pass
- confidence: sure

## Canceling a drag after host shrink restores an off-canvas window
- where: packages/hud/src/widgets/window/windowDrag.ts:74 (createWindowDrag.cancel)
- scenario: Start dragging a window at x=700 on a 1000 px canvas, shrink the host to 500 px while held, and cancel. The edit restores its original x=700 directly through place, bypassing the new host clamp. Later draws at the same size leave it offscreen. Cancellation should restore the origin as constrained by the current host.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/window/window.ts
- size: function
- cause: rollback bypasses current host constraints
- confidence: sure

## Wide resize bands can consume a bare passing window's entire move grip
- where: packages/hud/src/widgets/window/windowLayout.ts:37 (windowLayoutFor)
- scenario: Set titlebar false and interior pass with metrics.edge 16 to make resizing easier and leave grip at 14. Every point in the painted top grip is a resize zone and the interior passes, so the window cannot be moved. The layout needs a usable move band or must reject incompatible metrics.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/window/windowFrame.ts
- size: function
- cause: grip extent can be smaller than the resize band
- confidence: sure

## The grip's visible lower dots can pass presses through to the canvas
- where: packages/hud/src/widgets/window/windowFrame.ts:115 (drawWindowFrame)
- scenario: Use a bare passing window with a compact 10 px grip and the default 6 px resize band. The lower dots are centered at y+10 and extend beyond the grip, so pressing the lower half goes to the passing interior. The dots should sit inside the actual move strip.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/window/windowLayout.ts
- size: function
- cause: grip glyph can exceed the move strip
- confidence: sure

## A custom stance with border-style none still draws a window border
- where: packages/hud/src/widgets/window/windowFrame.ts:102 (drawWindowFrame)
- scenario: Give a stance a positive border width and border-style none. The corresponding DOM panel hides its border, but the HUD window maps none to solid and draws the ring.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: unsupported border styles fall back to solid
- confidence: sure

## Dragging away and back to the close box still closes the window
- where: packages/hud/src/widgets/window/windowDrag.ts:92 (createWindowDrag.release)
- scenario: Press the close box, drag out past the dispatcher threshold, return to the box, and release. The move records was.at but the close branch ignores it, invoking onClose after a drag. The close click should be canceled once the press becomes a drag.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: close branch ignores drag state
- confidence: sure

## Files read

packages/hud/src/widgets/rect.ts
packages/hud/src/widgets/text.ts
packages/hud/src/widgets/widgets.stories.module.css
packages/hud/src/widgets/window/roundZones.ts
packages/hud/src/widgets/window/window.ts
packages/hud/src/widgets/window/windowDrag.ts
packages/hud/src/widgets/window/windowFrame.ts
packages/hud/src/widgets/window/windowLayout.ts
packages/hud/src/widgets/window/windowLook.ts
packages/hud/src/widgets/window/zones.ts

<!-- done: 8 findings, files read: 10 -->
