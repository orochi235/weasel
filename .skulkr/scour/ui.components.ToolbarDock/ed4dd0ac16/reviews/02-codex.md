## Server rendering a placed toolbar throws
- where: packages/ui/src/components/ToolbarDock/barHosts.ts:27 (useBarHosts)
- scenario: Render a ToolbarDock with a top dock and one assigned toolbar using ReactDOMServer → the render calls document.createElement and throws before the workspace can render. The dock needs a server-safe rendering path.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
- size: design
- cause: DOM host creation during render
- confidence: sure

## Development warnings retain removed toolbar IDs indefinitely
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:46 (warnNowhere)
- scenario: In development, open and close documents with document-specific toolbar IDs while their configured dock is unavailable and floating is disabled → every warned ID and dock signature remains in the module map after the dock unmounts.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module warning cache
- confidence: sure

## Empty docks on the same edge share one drop target
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:95 (emptyDropAt)
- scenario: Offer two empty bottom docks and allow a dragged top toolbar into both → their strips cover the same rectangle and every hit selects the first dock. The second dock cannot be reached by pointer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/floatingLayer.tsx, packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: design
- cause: empty strip geometry depends only on edge
- confidence: sure

## Keyboard moves enter rows whose toolbars are all hidden
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:205 (keyTarget)
- scenario: In a top dock with rows [A], [hidden], [B], focus A and press Alt+Down → A moves into the hidden row instead of stepping directly to B's visible row. An extra press is required even though the intermediate row took no room.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard traversal uses raw row indices
- confidence: sure

## Nested ToolbarDocks participate in the outer dock's hit testing
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:85 (measureDocks)
- scenario: Put an inner ToolbarDock in an outer one's workspace and use a common dock ID such as top in both → dragging over the inner toolbar resolves a row and slot from the inner dock, then applies those indices to the outer top dock. Only the outer instance's own targets should affect its drag.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts, packages/ui/src/components/ToolbarDock/useDockDrag.ts
- size: design
- cause: descendant queries cross dock instance boundaries
- confidence: sure

## The final pointer position does not determine the drop
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:142 (useDockDrag)
- scenario: Drag over dock A, then release over dock B with no intervening pointermove delivered at the release coordinates → onEnd commits the cached target in A. A release that first crosses the threshold can also activate without any onMove, leaving no drop at all. The release position should determine the target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointerup coordinates ignored
- confidence: sure

## A drag can commit to a dock removed by the host
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:136 (useDockDrag)
- scenario: Start dragging A toward an allowed right dock, then hide that dock while holding the pointer and move or release over its old rectangle → the measured target still names right, and moveBar recreates that dock key in the emitted layout. The drag should honor the current dock configuration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale drag target applied to current layout
- confidence: sure

## A no-op drop can move a toolbar past a hidden neighbor
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:79 (spreadTarget)
- scenario: Lay out [A, hidden, B] at the start of one row, drag A past the drag threshold while keeping it before B, and drop in its original visible slot → the translated index inserts A immediately before B, emitting [hidden, A, B]. When hidden returns it is now on the opposite side of A, although A never changed its visible slot.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/useDockDrag.ts
- size: function
- cause: visible gap translation loses the original full-row position
- confidence: sure

## Recreating bar definitions discards an unacknowledged move
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:75 (useDockDrag)
- scenario: A host keeps passing the same layout prop, observes a move without adopting it, then updates one toolbar's content and supplies a fresh bars array as documented → resolveLayout returns a fresh derived object and the dock snaps back. The documented hold lasts until the host passes its next layout.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
- size: design
- cause: hold tied to derived layout identity
- confidence: sure

## Removed toolbars leave their handle closures in a mounted dock
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:199 (useStableHandlers)
- scenario: A long-lived movable dock shows and removes toolbars with fresh document-specific IDs → each ID and both of its closures stay in the map for the life of the dock despite removal of its toolbar and portal host.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stable handler cache has no eviction
- confidence: sure

## The spring takes a gap even when every end toolbar is hidden
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:108 (ToolbarDock)
- scenario: In a left dock with a single visible start toolbar and a hidden end toolbar, give the dock just enough vertical room for the visible toolbar → the spring stays as a flex item, consumes one dock gap, and can squeeze or overflow the visible toolbar. The hidden end toolbar should take no room.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: function
- cause: spring rendered from layout membership alone
- confidence: sure

## Keyboard move announcements omit the destination dock
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:245 (placeWords)
- scenario: With three horizontal docks and a single toolbar, press Alt+Down twice to move it to each successive dock → both announcements say row 1, position 1 of 1. The destination is missing, and the second identical string produces no live-region text change.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: announcement omits dock identity
- confidence: sure

## A toolbar's text direction can reverse its keyboard moves
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:176 (useDockDrag)
- scenario: Put a toolbar with an explicitly LTR handle in a top row laid out RTL → Alt+Right advances to the next logical slot, which is physically left. Pointer hit testing reads the row's direction and keyboard routing should follow that same geometry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: direction taken from handle instead of dock geometry
- confidence: sure

## Fractional destination rows throw in the public move helper
- where: packages/ui/src/components/ToolbarDock/layout.ts:180 (moveBar)
- scenario: Call moveBar with dock top containing two rows and a destination row of 0.5 without newRow → the bounds comparison passes and rows[0.5].splice throws. A computed non-integer row needs consistent normalization or explicit validation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: row index bounds check does not ensure an integer
- confidence: sure

## Custom dock handles lose focus on keyboard moves between slots
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)
- scenario: Build a custom toolbar with the public useDockHandle hook and spread its props onto a focusable lead. Press Alt+Down to move into another dock → reparenting blurs the lead, and focus restoration looks only for the private Bar lead marker that the hook's props never add. Subsequent keystrokes no longer reach the handle.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockContext.ts
- size: function
- cause: focus recovery depends on markup absent from public handle props
- confidence: sure

## A dragged floating toolbar stays behind later floating toolbars
- where: packages/ui/src/components/ToolbarDock/floatingLayer.tsx:28 (floatPlaces)
- scenario: Float two toolbars, then drag the first into the area occupied by the second → it follows the pointer behind the second toolbar and can disappear entirely under it. The active toolbar needs to paint above stationary floating toolbars while it is being dragged.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: line
- cause: drag styling leaves floating paint order unchanged
- confidence: likely

## Files read

packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
packages/ui/src/components/ToolbarDock/barHosts.ts
packages/ui/src/components/ToolbarDock/dockContext.ts
packages/ui/src/components/ToolbarDock/dockDrop.ts
packages/ui/src/components/ToolbarDock/dockTear.ts
packages/ui/src/components/ToolbarDock/floatingLayer.tsx
packages/ui/src/components/ToolbarDock/index.ts
packages/ui/src/components/ToolbarDock/lab/ToolbarDock.stories.module.css
packages/ui/src/components/ToolbarDock/lab/ToolbarDock.stories.tsx
packages/ui/src/components/ToolbarDock/layout.ts
packages/ui/src/components/ToolbarDock/useDockDrag.ts
<!-- done: 16 findings, files read: 12 -->
