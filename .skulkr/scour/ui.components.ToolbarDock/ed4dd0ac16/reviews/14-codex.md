## A keyboard move can focus a nested dock's handle
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)
- scenario: An outer bar's custom render places an inner ToolbarDock before the outer bar's own custom handle. Focus the outer handle and press Alt+Down to move its bar to another row. The host move blurs it, and the unscoped query focuses the inner dock's first handle instead of restoring the outer handle.
- evidence: read
- severity: medium
- size: line
- cause: Unscoped handle lookup
- confidence: sure

## The drop switches ends at the midpoint of the bars instead of the open gap
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:185 (dropAt)
- scenario: A start toolbar spans x=0–400 and an end toolbar spans x=900–1000. Drop a third toolbar at x=610. That point is in the start half of the 400–900 opening, but comparing the centers at 200 and 950 puts it at the end and displays the end marker.
- evidence: read
- severity: medium
- size: function
- cause: Bar midpoints reused as gap boundaries
- confidence: sure

## A dock drag can swallow the click from a second finger
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:135 (barRun)
- scenario: Touch a toolbar handle and drag it with one finger, then touch a workspace button with a second finger. Release the drag finger, then the button finger while the release-click guard is still armed. With no intervening pointerdown, the guard accepts the button finger's click and suppresses the button action. The press already carries the drag pointer's id, and the click guard supports filtering by it.
- evidence: read
- severity: medium
- size: line
- cause: Release-click guard has no pointer id
- confidence: sure

## A torn bar stays floating after the host revokes permission
- where: packages/ui/src/components/ToolbarDock/floatingLayer.tsx:31 (floatPlaces)
- scenario: Tear a floatable docked bar away from its row and hold the pointer still. Have the host replace its definition with one that keeps the id and dock list but turns off float. The old drag view still renders a floating bar and a held dock slot until the pointer moves or the drag ends. The permission change should take effect while the drag is stationary.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/useDockDrag.ts, packages/ui/src/components/ToolbarDock/dockPointer.ts
- size: function
- cause: Rendered drag view outlives the permissions used to create it
- confidence: sure

## A mirrored dock reverses the meaning of a pointer insertion
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:150 (measureDocks)
- scenario: Put an LTR top dock under a horizontal CSS reflection such as scaleX(-1), with two start bars. The first bar is physically on the right. Drop a third bar at the physical right edge, before the first bar in the reflected row. The measured row still starts on the physical left and its midpoint list decreases, so hit testing inserts toward the logical end.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts
- size: design
- cause: Client rectangle order inferred from CSS direction alone
- confidence: sure

## Empty-dock strips overlap in a short dock
- where: packages/ui/src/components/ToolbarDock/floatingLayer.tsx:59 (stripAt)
- scenario: Use a 120px-high workspace with one 24px top row and three eligible empty docks on each of the top and bottom edges, with 24px strips. The top strips occupy y=24–96 and the bottom strips y=48–120. Drag over the shared region and only the first matching strip receives the drop, even where another strip is painted over it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css, packages/ui/src/components/ToolbarDock/dockTear.ts
- size: design
- cause: Each edge allocates its strips without a shared space budget
- confidence: sure

## Repeating a keyboard move after a host reset produces no new live announcement
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:140 (useDockDrag)
- scenario: Move a toolbar from the first row to the second by keyboard. Have the host restore the original layout using a new layout object, then repeat the move. The destination sentence equals the string still in state after the first move, so the live region's text never changes for the second move.
- evidence: read
- severity: low
- size: function
- cause: Live-region state is keyed only by announcement text
- confidence: sure

## A hidden DOM toolbar still creates a gap and a drop slot
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:71 (isDrawn)
- scenario: A custom bar keeps its controls mounted in a wrapper with the HTML hidden attribute. In a row between two visible bars, the wrapper still makes the portal host nonempty. The dock gives the empty slot flex gaps, inserts its zero-width midpoint in the drag geometry, and counts it for keyboard moves. A toolbar with no rendered box should keep its stored position without participating in the visible row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css, packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
- size: design
- cause: DOM child presence is used as a proxy for visible layout
- confidence: sure

## Floating placement can shrink the bar against the right edge
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:67 (.floating)
- scenario: Restore a free floating horizontal bar with a menu-overflow Bar at x=350 in a 400px-wide dock. Its natural width is 160px. The absolutely positioned wrapper has auto width and an auto right inset, so it can shrink to the remaining 50px. Placement then measures that squeezed wrapper and treats the small width as the footprint to fit against the edge, leaving controls folded even though shifting the bar left would fit its natural width.
- evidence: read
- severity: medium
- size: line
- cause: Floating footprint depends on the placement that consumes it
- confidence: likely

## Dock touch handling can scroll instead of dragging a custom span handle
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:45 (.root)
- scenario: A custom toolbar puts the props from useDockHandle on a plain inline span. Begin a vertical touch drag on it inside a scrollable pane. The browser ignores touch-action on the non-replaced inline span, allowing a native pan to cancel the drag even though the rule promises to reserve touches on custom handles for the dock.
- evidence: read
- severity: medium
- size: line
- cause: touch-action applied to an element without an eligible box
- confidence: sure

## A wrapped side row uses its dock's direction to group its own lines
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:144 (measureDocks)
- scenario: Style a wrapping left dock so a row has RTL direction while its dock element remains LTR. Enough bars wrap into a second column. The row lays that column to the left of the first, but the measurement uses the dock's LTR cross-axis order for line detection. It merges the columns and compares a single list of vertical midpoints that restarts partway through.
- evidence: read
- severity: low
- size: function
- cause: Row wrapping and dock column order share a direction flag
- confidence: sure

## Files read

packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
packages/ui/src/components/ToolbarDock/ToolbarDock.stories.module.css
packages/ui/src/components/ToolbarDock/ToolbarDock.stories.tsx
packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
packages/ui/src/components/ToolbarDock/dockContext.ts
packages/ui/src/components/ToolbarDock/dockDrop.ts
packages/ui/src/components/ToolbarDock/dockPointer.ts
packages/ui/src/components/ToolbarDock/dockTear.ts
packages/ui/src/components/ToolbarDock/floatingLayer.tsx
packages/ui/src/components/ToolbarDock/index.ts
packages/ui/src/components/ToolbarDock/layout.ts
packages/ui/src/components/ToolbarDock/testing/dockHarness.tsx
packages/ui/src/components/ToolbarDock/useDockDrag.ts

<!-- done: 10 findings, files read: 13 -->
