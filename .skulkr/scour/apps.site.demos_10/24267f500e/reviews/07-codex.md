## Resize and translation commit the last move sample instead of the release position
- where: apps/site/demos/RotatedResizeMathDemo.tsx:117 (handleEnd)
- scenario: Drag a green handle, then release at a position farther along than the last pointermove. The hook supplies the actual release point, but the demo commits the previous preview. If there was no intermediate move, it commits the start pose despite the hook reporting movement.
- evidence: read
- severity: medium
- fix: apps/site/demos/RotatedResizeMathDemo.tsx
- size: function
- cause: release coordinates ignored
- confidence: sure

## A cancelled or click-only resize changes the fixed-corner ledger
- where: apps/site/demos/RotatedResizeMathDemo.tsx:184 (handlePointerDown)
- scenario: Complete a bottom-right resize, then press the top-left handle and hit Escape, or release without moving. All four poses keep the previous committed geometry, but the idle ledgers now show the opposite corner from the one pinned by the last resize.
- evidence: read
- severity: low
- fix: apps/site/demos/RotatedResizeMathDemo.tsx
- size: function
- cause: persistent ledger anchor updated on press
- confidence: sure

## The handle hit region can select a different visible corner
- where: apps/site/demos/RotatedResizeMathDemo.tsx:159 (handlePointerDown)
- scenario: Resize the green rectangle until its width is between one-half and one full handle size. The two handle centers on an edge still lie outside each other's painted squares, but each lies inside the other's hit region. Press the center of the later-listed handle and the loop selects the earlier one, pinning the wrong corner.
- evidence: read
- severity: medium
- fix: apps/site/demos/RotatedResizeMathDemo.tsx
- size: line
- cause: full handle width passed as hit radius
- confidence: sure

## Three fixed panel columns push the comparison off narrow screens
- where: apps/site/demos/RotatedResizeMathDemo.css:12 (.rrmd-grid)
- scenario: Open the demo with a 600px content pane. Three 320px panels plus two gaps are forced into each row, pushing the third panel beyond the pane. The page requires horizontal scrolling to see the comparison even though each panel fits individually.
- evidence: read
- severity: medium
- fix: apps/site/demos/RotatedResizeMathDemo.css
- size: line
- cause: unconditional three-column grid
- confidence: sure

## Routing controls keep a 620px layout when the pane is narrower
- where: apps/site/demos/RoutingDemo.module.css:5 (.demo)
- scenario: Open the routing demo in a pane with 500px of content width. The 380px stage fits, but the controls wrap against a 620px parent and the demo creates horizontal overflow even when the current trace fits. The controls should wrap within the available width.
- evidence: read
- severity: low
- fix: apps/site/demos/RoutingDemo.module.css
- size: line
- cause: fixed outer width
- confidence: sure

## Restarting the rig track briefly displays the previous run's blend
- where: apps/site/demos/RigDemo.tsx:220 (RigDemo)
- scenario: Stop the track while the displayed blend is near 0.5, then play it again. Stopping returns the rig to pose A and clears the ref, but leaves the React readout state at 0.5. The first render with playing enabled shows 0.5 for the new run until the animator delivers a tick.
- evidence: read
- severity: low
- fix: apps/site/demos/RigDemo.tsx
- size: line
- cause: only one copy of the blend reset on stop
- confidence: sure

## Bend rotates the roots of newly drawn bone chains
- where: apps/site/demos/RigToolsDemo.tsx:70 (RigTools)
- scenario: In the bone tool, clear the active joint with Escape, then drag from empty space to create a second root and its child. Raise bend. The original shoulder root stays at its bind angle, but the new chain's root rotates along with its child because only the first array entry is excluded. At the same bend the two chain roots should follow the same rule.
- evidence: read
- severity: medium
- fix: apps/site/demos/RigToolsDemo.tsx
- size: line
- cause: array position used to identify a root
- confidence: sure

## Files read

apps/site/demos/ResizeSnapDemo.tsx
apps/site/demos/RigDemo.tsx
apps/site/demos/RigToolsDemo.tsx
apps/site/demos/RotatedResizeMathDemo.css
apps/site/demos/RotatedResizeMathDemo.tsx
apps/site/demos/RoutingDemo.module.css

<!-- done: 7 findings, files read: 6 -->
