## A round window ignores its configured minimum height
- where: packages/hud/src/widgets/window/windowLayout.ts:40 (windowLayoutFor)
- scenario: Create a round window at 100 × 100 with minHeight 120. It opens at 100 × 100 and can shrink to 80 × 80. A square window must honor the larger of its two configured minima.
- evidence: read
- severity: medium
- size: function
- cause: round minimum derived only from minimum width
- confidence: sure

## The top resize band steals part of the drawn close box
- where: packages/hud/src/widgets/window/zones.ts:42 (zoneAt)
- scenario: With the default metrics, the close box starts 5 px below the window top, but the first 6 px are the north resize band. Pressing the upper pixel of the close target starts resizing instead of closing. A thicker supported grab band steals more of the target, and edge 20 with the default titlebar steals it entirely.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/window/windowFrame.ts, packages/hud/src/widgets/window/windowLayout.ts
- size: function
- cause: overlapping close and resize geometry
- confidence: sure

## A round window cannot shrink diagonally with a one-axis corner pull
- where: packages/hud/src/widgets/window/roundZones.ts:50 (squareDrag)
- scenario: On a 160 px round window, pull the southeast rim 20 px left while holding the pointer's y steady. The width candidate is 140 and the height candidate is 160, so the window stays at 160. The same handle grows on a horizontal outward pull. The diagonal resize should respond to the inward component too.
- evidence: read
- severity: medium
- size: function
- cause: maximum extent discards inward travel
- confidence: sure

## Host clamping moves the frame after its content has already been drawn
- where: packages/hud/src/widgets/window/window.ts:178 (createWindow.draw)
- scenario: On a 500 px canvas, place a content-bearing window at x=350 with width 140, then shrink the canvas to 400 px. The HUD captures the content rectangle at the old x before draw clamps the frame to x=260. The first frame after the resize shows the content and clip displaced from their frame.
- evidence: read
- severity: medium
- fix: packages/hud/src/layerDraw.ts
- size: design
- cause: bounds updated in the second rendering pass
- confidence: sure

## Canceling a drag can restore a window outside a resized canvas
- where: packages/hud/src/widgets/window/windowDrag.ts:67 (createWindowDrag)
- scenario: Start moving a 100 px window at x=500 on an 800 px canvas. Shrink the canvas to 400 px during the drag, let the draw clamp the window, then cancel the gesture. Cancellation restores x=500 from the edit snapshot. The next draw sees the same canvas dimensions and leaves the window completely offscreen.
- evidence: read
- severity: medium
- size: function
- cause: rollback bypasses current host constraints
- confidence: sure

## Dragging the close box and returning to it closes the window
- where: packages/hud/src/widgets/window/windowDrag.ts:92 (createWindowDrag.release)
- scenario: Press the close box, drag well outside it, return and release inside. HUD drag delivery sets was.at and then delivers up. The close handler still runs, unlike the content click path, which rejects a release after a drag.
- evidence: read
- severity: medium
- size: line
- cause: close activation ignores drag state
- confidence: sure

## Allowed compact window sizes can erase the entire content area
- where: packages/hud/src/widgets/window/windowLayout.ts:39 (windowLayoutFor)
- scenario: A caller gives a titled tool window minHeight 28 to allow a compact layout, then drags down to that minimum. Default chrome takes 24 px above and 6 px below, leaving contentRect.height at -2. The layer skips the painter entirely. The effective minimum needs to account for the chrome, or the layout needs to adapt to the available size.
- evidence: read
- severity: medium
- size: function
- cause: configured minimum bypasses frame geometry
- confidence: sure

## North resize can leave the titlebar unreachable on an unchanged canvas
- where: packages/hud/src/widgets/window/windowDrag.ts:85 (createWindowDrag.dragTo)
- scenario: Start a north-edge resize at y=30, drag 80 px above its start under pointer capture and release. The window top ends at y=-50 and the default 24 px titlebar is fully outside the canvas. Since canvas dimensions did not change, draw never pulls it back. The resize should keep its north handle and titlebar reachable.
- evidence: read
- severity: medium
- size: function
- cause: resize travel ignores host limits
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
