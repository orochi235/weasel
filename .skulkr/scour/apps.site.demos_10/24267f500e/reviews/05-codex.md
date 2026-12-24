## Rotated resize commits the last move instead of the release position
- where: apps/site/demos/RotatedResizeMathDemo.tsx:113 (handleEnd)
- scenario: Scroll the page with a corner drag held, then release without another pointermove. The hook reports the release in the scrolled canvas coordinates, but the rectangles commit the previous preview. A release displaced from the press with no intervening move commits the starting poses.
- evidence: read
- severity: medium
- fix: apps/site/demos/RotatedResizeMathDemo.tsx
- size: function
- cause: release point ignored
- confidence: sure

## A cancelled resize changes the fixed-corner ledger
- where: apps/site/demos/RotatedResizeMathDemo.tsx:186 (handlePointerDown)
- scenario: Resize from the bottom-right handle and release, then start a top-left resize and press Escape. The shapes return to their committed poses but the ledger remains on the opposite corner of the cancelled gesture. It should still show the corner pinned by the last committed resize.
- evidence: read
- severity: low
- fix: apps/site/demos/RotatedResizeMathDemo.tsx
- size: line
- cause: persistent ledger anchor changed at press
- confidence: sure

## The rotated resize can strand visible handles outside its pressable area
- where: apps/site/demos/RotatedResizeMathDemo.tsx:144 (handlePointerDown)
- scenario: Grab a green corner and enlarge the rectangle past the canvas edge. Pointer capture permits the resize, and the overflow-visible handle SVG still draws the corner outside the canvas. Clicking that visible handle in the grid gap cannot start a resize because the press must be inside the canvas content box. A visible handle should remain usable.
- evidence: read
- severity: medium
- fix: apps/site/demos/RotatedResizeMathDemo.tsx, apps/site/demos/RotatedResizeMathDemo.css
- size: function
- cause: visible handle bounds exceed the pointer surface
- confidence: sure

## The median panel stops recovering the correct size on successive drags
- where: apps/site/demos/RotatedResizeMathDemo.tsx:93 (handleMove)
- scenario: Drag the bottom-right handle 40 px horizontally and release, then drag it another 40 px horizontally. The first drag makes teal rotate slightly and orange grow by 40 px with no height change. The second drag projects into teal's now different rotation and starts from orange's different size. The median height then takes teal's value, which differs from green's, despite the panel stating it recovers size. For a demonstration of the median recovering size, the three alternatives need to evaluate each resize from a common start pose.
- evidence: read
- severity: low
- fix: apps/site/demos/RotatedResizeMathDemo.tsx, apps/site/demos/rotatedResize/panels.tsx
- size: design
- cause: repeated projections compound from divergent poses
- confidence: sure

## Bend rotates any root joint added after the first root
- where: apps/site/demos/RigToolsDemo.tsx:70 (RigTools)
- scenario: Clear the active joint in the bone tool, draw a second root chain, then move the bend slider. The first joint in the skeleton keeps its bind rotation, but the new root rotates by the bend amount and swings its entire chain. Root joints should be treated consistently when applying the bend.
- evidence: read
- severity: medium
- fix: apps/site/demos/RigToolsDemo.tsx
- size: line
- cause: root identified by array position
- confidence: sure

## Read-only resize comparison panels block touch scrolling
- where: apps/site/demos/RotatedResizeMathDemo.css:1 (.rrmd-panel)
- scenario: On a touch screen, swipe vertically starting on the Live overlay or Median panel. Their SVGs pass pointer input through to the wrapper, whose touch-action disables native scrolling even though the wrapper has no drag handler. Swiping over these read-only panels should scroll the page.
- evidence: read
- severity: low
- fix: apps/site/demos/RotatedResizeMathDemo.css, apps/site/demos/rotatedResize/panels.tsx
- size: line
- cause: touch suppression shared by interactive and read-only panels
- confidence: sure

## Files read
apps/site/demos/ResizeSnapDemo.tsx
apps/site/demos/RigDemo.tsx
apps/site/demos/RigToolsDemo.tsx
apps/site/demos/RotatedResizeMathDemo.css
apps/site/demos/RotatedResizeMathDemo.tsx
apps/site/demos/RoutingDemo.module.css
<!-- done: 6 findings, files read: 6 -->
