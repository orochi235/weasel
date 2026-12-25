## Touch pinch changes the locked scale when it starts outside the pinch clamp
- where: packages/core/src/interactions/actions/defaults/touchZoom.ts:80 (createTouchZoomAction)
- scenario: Configure touch zoom with axis x and max 4 on a view whose y scale is 6, for example after using a separately configured keyboard zoom. The first two-finger move clamps y to 4 even though the option promises scaling only on x.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a factor of 1 still clamps the unselected axis
- confidence: sure

## Drag pan drops movement delivered with pointer release
- where: packages/core/src/interactions/actions/defaults/viewportDragPan.ts:142 (viewportDragPanAction)
- scenario: The last move is at client x=60 and the pointerup is at x=70. The dispatcher sends the release position to onEnd without an onMove. The committed view stops at x=60's pan offset, and any coast is computed without the final segment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit ignores the release drag context
- confidence: sure

## Dragging back from a camera bound has a dead zone
- where: packages/core/src/interactions/actions/defaults/viewportDragPan.ts:127 (viewportDragPanAction)
- scenario: On a canvas with fixed viewBounds, drag 50 px past an edge and reverse by 10 px. The view stays pinned until the full 50 px is retraced, even though the reverse movement is allowed by the bounds. The post-write read captures the constrained camera as seen, so the next move keeps using the pre-clamp base.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cumulative drag baseline retains rejected motion
- confidence: sure

## Wheel and key zoom can change the axis they promise to hold
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:178 (createViewportZoomAction)
- scenario: With axis x, max 4 and a starting y scale of 6, a wheel sample or Cmd+= changes y scale to 4 and also shifts y about a nonzero anchor. The option promises to retain both values, as the Fit Content path does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both axes are clamped in the wheel and keyboard paths
- confidence: sure

## Single-axis Fit Content interprets rotated content in its unrotated frame
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:227 (holdFitToAxis)
- scenario: A custom view dep reports a vertical line rotated by 90 degrees as a framed rect with width zero. Fit Content on x computes a fit for the drawn horizontal line, then discards it because the original width was zero. It keeps the old scale and centers on the original x instead of fitting the drawn extent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axis selection uses raw bounds after the fit uses world-aligned bounds
- confidence: sure

## Single-axis Fit Content moves the camera when its host has no area
- where: packages/core/src/interactions/actions/defaults/viewportZoom.ts:233 (holdFitToAxis)
- scenario: A canvas collapsed to zero width reports a measurable zero-width host and vertical-line content. Fit Content on x gets the original view back from fitViewToBounds because the host has no area, then overwrites x with the line's x anyway. The camera should retain its position until a fit is possible.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the zero-extent branch overrides the fit helper's unchanged result
- confidence: sure

## Files read

packages/core/src/interactions/actions/defaults/toolActivate.ts
packages/core/src/interactions/actions/defaults/toolResetToDefault.ts
packages/core/src/interactions/actions/defaults/touchZoom.ts
packages/core/src/interactions/actions/defaults/undoRedo.ts
packages/core/src/interactions/actions/defaults/viewportDragPan.ts
packages/core/src/interactions/actions/defaults/viewportWheelPan.ts
packages/core/src/interactions/actions/defaults/viewportZoom.ts

<!-- done: 6 findings, files read: 7 -->
