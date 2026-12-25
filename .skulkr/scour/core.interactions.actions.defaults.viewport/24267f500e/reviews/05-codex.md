## A pinch that starts with coincident contacts jumps to maximum zoom
- where: packages/core/src/interactions/actions/defaults/touchZoom.ts:56 (createTouchZoomAction)
- scenario: Two contacts start at the same reported position, so the measured spread is zero. When the first separated sample arrives at 20 CSS pixels, the action divides by the invented one-pixel baseline and takes a 1× view to the 8× cap. The first positive spread should establish the zoom baseline because the prior geometry has no usable ratio.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/defaults/touchZoom.ts
- size: function
- cause: synthetic baseline for zero spread
- confidence: sure

## Bounded drag pan sticks at the edge after the pointer reverses
- where: packages/core/src/interactions/actions/defaults/viewportDragPan.ts:139 (viewportDragPanAction onMove)
- scenario: On a SceneCanvas with viewBounds, drag until the requested camera is 50 pixels beyond a bound, then reverse 10 pixels. The canvas clamps the write and the action saves that clamped view as seen while retaining the old base. The reverse move still requests a position 40 pixels past the bound, so the camera stays stuck until the pointer retraces all the excess travel. Rebasing after the clamped write would let it move away from the edge immediately.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/viewportDragPan.ts
- size: function
- cause: cumulative pointer baseline survives a clamped write
- confidence: sure

## Axis-locked zoom changes the locked axis when its scale is outside the clamp
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:178 (createViewportZoomAction), packages/core/src/interactions/actions/defaults/viewportZoom.ts:194 (createViewportZoomAction), packages/core/src/interactions/actions/defaults/touchZoom.ts:80 (createTouchZoomAction)
- scenario: Configure x-only zoom with max 4 and start with a valid anisotropic camera at x scale 1 and y scale 6. Wheel, trackpad pinch, key zoom, and touch pinch all pass a y factor of 1 to zoomAt, which still clamps y to 4 and can shift its translation. Fit Content explicitly preserves the same y scale. The zoom actions promise to hold the other axis, with touch still allowed to pan it by the centroid delta.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/viewportZoom.ts, packages/core/src/interactions/actions/defaults/touchZoom.ts
- size: function
- cause: unit multiplier still applies the clamp
- confidence: sure

## Axis-locked Fit Content discards the fit of a rotated line
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:209 (createViewportZoomAction), packages/core/src/interactions/actions/defaults/viewportZoom.ts:227 (holdFitToAxis)
- scenario: A custom view's contentBounds returns a framed vertical line with width zero rotated 90 degrees. With axis x, fitViewToBounds computes the drawn box and fits its positive horizontal extent. holdFitToAxis then checks the untransformed width, treats the line as having no horizontal extent, and substitutes its original x and current scale. The horizontal fit should use the drawn bounds throughout.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/defaults/viewportZoom.ts
- size: function
- cause: axis hold checks bounds before frame projection
- confidence: sure

## An active drag pan drops the final movement carried by pointerup
- where: packages/core/src/interactions/actions/defaults/viewportDragPan.ts:142 (viewportDragPanAction onEnd)
- scenario: Drag the hand tool to 50 pixels from the press, then release at 60 pixels with no intervening pointermove. The dispatcher gives the running action the release coordinates through onEnd, but the action ignores that context and ends the pan at 50 pixels. The committed camera and any coast should begin at the release point. A cancelled drag should still end at its last live position.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/viewportDragPan.ts
- size: function
- cause: commit ignores the terminal drag sample
- confidence: sure

## Files read
packages/core/src/interactions/actions/defaults/toolActivate.ts
packages/core/src/interactions/actions/defaults/toolResetToDefault.ts
packages/core/src/interactions/actions/defaults/touchZoom.ts
packages/core/src/interactions/actions/defaults/undoRedo.ts
packages/core/src/interactions/actions/defaults/viewportDragPan.ts
packages/core/src/interactions/actions/defaults/viewportWheelPan.ts
packages/core/src/interactions/actions/defaults/viewportZoom.ts

<!-- done: 5 findings, files read: 7 -->
