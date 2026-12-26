## A covered box center can redirect a connection to the box in front
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:67 (connectAction)
- scenario: Overlap two destination boxes so that the front box covers the rear box's center but leaves part of the rear box exposed. Release over the exposed part within snap reach of the rear center. The borrowed center source can snap the endpoint onto the covered center, where the drop picker returns the front box. The rear center should be omitted when picking at it would link a different box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/21-surfaces/centers.ts (reuse its picker-backed source)
- size: line
- cause: snap candidates bypass the drop picker
- confidence: sure

## A constrained connector preview can commit at a different angle
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:89 (connectAction)
- scenario: Hold Shift while connecting boxes and release with the constrained preview endpoint inside a destination whose center is off the constraint ray. The committed line jumps to that center and loses the angle shown during the drag. The overlay should show the actual endpoint the release would commit, and the constraint should be honored when deciding whether the target can be connected.
- evidence: read
- severity: medium
- size: function
- cause: commit replaces the constrained endpoint
- confidence: sure

## Moving the routing lab's viewport during a box drag displaces the box from the pointer
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:58 (BoxHandle)
- scenario: Drag a box in a scrollable guide frame, scroll the frame with a mouse wheel or trackpad outside the canvas while the pointer is still down, then move the pointer. The next update uses the stage's old client origin, so the grabbed point is displaced by the scroll delta. It should follow the pointer through the stage's current client bounds.
- evidence: read
- severity: medium
- size: function
- cause: client origin captured only at press
- confidence: likely

## A lever edit can split a box drag into multiple undo steps
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:67 (BoxHandle)
- scenario: Start moving a box, then use a second pointer to change a route lever before continuing and releasing the box. Labkit's state and config writes share the last-write gesture, so the lever edit interrupts the position draft and the next move opens another history step from a partially moved position. Undoing the drag should return the box to its press position in one step.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useStateWrites.ts, packages/labkit/src/trial/useWriteGestures.ts
- size: design
- cause: scene draft ownership inferred from the most recent trial write
- confidence: sure

## A connection can still start from a box hidden or locked during the drag
- where: apps/guide-stoat/src/steps/22-editing/connect.ts:62 (connectAction)
- scenario: Start a connection from Work, then use a second pointer to hide or lock Work in Paint order while holding the drag. Releasing over Start still creates a connection from Work. The layer and node controls can change these flags without deleting the source, and the action only rechecks its role. The drag should stop offering and committing that source once it becomes unavailable.
- evidence: read
- severity: medium
- size: line
- cause: source recheck ignores visibility and lock gates
- confidence: sure

## The Style panel can show Mixed for two identical solid fills
- where: apps/guide-stoat/src/steps/22-editing/StylePanel.tsx:23 (PaintRow)
- scenario: Give Done the same opaque solid color as Start using the paint editor, then select both boxes. Start's initial fill omits the default solid kind, while the editor can write an explicit solid kind and an explicit opaque alpha. The boxes render the same color but the structural comparison reports Mixed, where the panel should show their shared solid paint.
- evidence: read
- severity: low
- size: function
- cause: paint records compared without normalizing defaults
- confidence: sure

## Files read

apps/guide-stoat/src/steps/22-editing/Stoat.tsx
apps/guide-stoat/src/steps/22-editing/StylePanel.tsx
apps/guide-stoat/src/steps/22-editing/connect.ts
apps/guide-stoat/src/steps/22-editing/menus.ts
apps/guide-stoat/src/steps/22-editing/prefs.ts
apps/guide-stoat/src/steps/22-editing/preset.ts
apps/guide-stoat/src/steps/24-paths/PathReadout.tsx
apps/guide-stoat/src/steps/24-paths/Paths.css
apps/guide-stoat/src/steps/24-paths/Paths.tsx
apps/guide-stoat/src/steps/24-paths/document.ts
apps/guide-stoat/src/steps/29-modes/HistoryPanel.tsx
apps/guide-stoat/src/steps/29-modes/ModeReadout.tsx
apps/guide-stoat/src/steps/29-modes/Modes.css
apps/guide-stoat/src/steps/29-modes/Modes.tsx
apps/guide-stoat/src/steps/29-modes/connect.ts
apps/guide-stoat/src/steps/29-modes/document.ts
apps/guide-stoat/src/steps/29-modes/modeDefs.ts
apps/guide-stoat/src/steps/29-modes/ports.ts
apps/guide-stoat/src/steps/29-modes/scope.ts
apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
apps/guide-stoat/src/steps/33-routing-lab/RoutingLab.css

<!-- done: 6 findings, files read: 21 -->
