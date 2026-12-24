## Restarting the track briefly shows the previous run's blend
- where: apps/site/demos/RigDemo.tsx:262 (RigDemo)
- scenario: Stop near pose B and immediately press play again. Stopping puts the rig at A and zeroes trackBlend.current, but the render for playing switches back to the old shownTrackBlend until an animator tick. The readout should start at zero with the rig.
- evidence: read
- severity: low
- size: line
- cause: stop resets the ref only
- confidence: sure

## Dropping a resize can discard the pointer's final displacement
- where: apps/site/demos/RotatedResizeMathDemo.tsx:113 (handleEnd)
- scenario: Release a corner or the green rectangle's body at a different coordinate from the last delivered pointermove. useHandleDrag supplies the release point and marks the drag moved, but the demo commits the last preview. If release is the first event with a different coordinate it even commits the starting poses. The final poses should reflect the release.
- evidence: read
- severity: medium
- size: function
- cause: release point ignored
- confidence: sure

## Cancelling a resize changes which corner the idle ledger reports
- where: apps/site/demos/RotatedResizeMathDemo.tsx:186 (handlePointerDown)
- scenario: Complete a bottom-right resize, then start dragging the top-left handle and press Escape. The committed rectangle reverts to the previous resize's result, but the idle ledger continues reporting the corner from the cancelled resize. A handle click without movement also changes the idle ledger. The ledger should retain the last completed resize's anchor.
- evidence: read
- severity: low
- size: function
- cause: committed ledger anchor updated at press
- confidence: sure

## Drag previews can paint across neighboring comparison panels
- where: apps/site/demos/RotatedResizeMathDemo.css:2 (.rrmd-ghost)
- scenario: Drag the green rectangle's body rightward across the next column. The captured drag keeps updating the poses, and the orange ghost is painted beyond its SVG viewport and over the following panel. The independent canvas previews should stay within their own stages.
- evidence: read
- severity: low
- size: line
- cause: visible overflow on the per-canvas SVG overlay
- confidence: sure

## Files read

apps/site/demos/ResizeSnapDemo.tsx
apps/site/demos/RigDemo.tsx
apps/site/demos/RigToolsDemo.tsx
apps/site/demos/RotatedResizeMathDemo.css
apps/site/demos/RotatedResizeMathDemo.tsx
apps/site/demos/RoutingDemo.module.css

<!-- done: 4 findings, files read: 6 -->
