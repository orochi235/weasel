## Rotated resize commits the last move instead of the release point
- where: apps/site/demos/RotatedResizeMathDemo.tsx:113 (handleEnd)
- scenario: Drag a green corner, then release at a different coordinate from the last pointermove, for example after scrolling the page with the pointer stationary. The hook reports the release point in canvas coordinates and marks the drag moved, but all four scenes commit the last preview. If release was the first changed point, they commit their starting poses. The final poses should use the release coordinates.
- evidence: read
- severity: medium
- fix: apps/site/demos/RotatedResizeMathDemo.tsx
- size: function
- cause: release coordinates discarded
- confidence: sure

## A resize handle can steal the press on its visible neighbor
- where: apps/site/demos/RotatedResizeMathDemo.tsx:160 (handlePointerDown)
- scenario: Shrink the green rectangle to a width smaller than the handle hit radius, then press the center of the later of two adjacent handles. Both squares pass the hit test because the demo passes the full drawn handle width as the radius. The first match wins even though the pointer is centered on the other handle, so the drag pins the wrong corner.
- evidence: read
- severity: low
- fix: apps/site/demos/RotatedResizeMathDemo.tsx
- size: function
- cause: oversized hit boxes with first-match priority
- confidence: sure

## Visible handles outside the green canvas cannot start a resize
- where: apps/site/demos/RotatedResizeMathDemo.tsx:83 (pressCoords)
- scenario: Body-drag the green rectangle down until its bottom corner handles are below the canvas in the grid gap. The SVG overlay allows visible overflow, so the handles still appear there. A press on one cannot start a resize because the overlay passes events through and the canvas bounds check rejects an outside point even if it reaches the wrapper.
- evidence: read
- severity: low
- fix: apps/site/demos/RotatedResizeMathDemo.tsx, apps/site/demos/RotatedResizeMathDemo.css, apps/site/demos/rotatedResize/panels.tsx
- size: function
- cause: visible overlay extends beyond the interactive region
- confidence: sure

## Files read

apps/site/demos/ResizeSnapDemo.tsx
apps/site/demos/RigDemo.tsx
apps/site/demos/RigToolsDemo.tsx
apps/site/demos/RotatedResizeMathDemo.css
apps/site/demos/RotatedResizeMathDemo.tsx
apps/site/demos/RoutingDemo.module.css

<!-- done: 3 findings, files read: 6 -->
