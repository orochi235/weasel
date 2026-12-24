## Rotated resize drops the pointer's release position
- where: apps/site/demos/RotatedResizeMathDemo.tsx:113 (handleEnd)
- scenario: Move a corner and release it at a different local point from the last move event, for example after scrolling the demo's container while holding the pointer still. The committed corner uses the last move's delta instead of the release delta. If the scroll was the only movement, the hook reports a drag but the demo commits the unchanged pose.
- evidence: read
- severity: medium
- size: function
- cause: release point ignored in favor of the last preview
- confidence: sure

## Cancelling a resize changes the fixed-corner ledger
- where: apps/site/demos/RotatedResizeMathDemo.tsx:186 (handlePointerDown)
- scenario: Complete a resize, start dragging a different corner, and press Escape. All four rectangles return to their committed poses, but their ledgers keep measuring the corner from the cancelled gesture. Clicking a different handle without dragging has the same effect. The idle ledgers should still describe the last committed resize.
- evidence: read
- severity: low
- size: function
- cause: persistent ledger anchor set at press
- confidence: sure

## Restarting the rig track initially shows its previous blend
- where: apps/site/demos/RigDemo.tsx:220 (RigDemo)
- scenario: Stop the track while its readout is near 1, then play it again. Stopping returns the figure to pose A and resets the ref, but the rendered blend state still holds the previous run's value. The first render of the restarted track can show that value until the animator publishes another tick.
- evidence: read
- severity: low
- size: line
- cause: stop resets only the sampled ref
- confidence: sure

## Files read
apps/site/demos/ResizeSnapDemo.tsx
apps/site/demos/RigDemo.tsx
apps/site/demos/RigToolsDemo.tsx
apps/site/demos/RotatedResizeMathDemo.css
apps/site/demos/RotatedResizeMathDemo.tsx
apps/site/demos/RoutingDemo.module.css
<!-- done: 3 findings, files read: 6 -->
