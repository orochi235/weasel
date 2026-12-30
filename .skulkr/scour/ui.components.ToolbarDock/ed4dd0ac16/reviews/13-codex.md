## Dragging across the tear threshold behaves differently under zoom
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:179 (tearStep)
- scenario: A toolbar in a dock scaled to 50% needs 48 dock pixels of travel past the row to clear the hard-coded 24 client-pixel tear distance. At 200%, 12 dock pixels suffice. Dock-relative pointer travel and floating placement already use local pixels, so the toolbar should tear at the same dock-relative distance at either scale. The new-row reach has the same mismatch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockDrop.ts, packages/ui/src/components/ToolbarDock/dockPointer.ts
- size: function
- cause: unconverted threshold compared to client coordinates
- confidence: sure

## A drag can relocate a toolbar back to its obsolete floating position
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:116 (barRun)
- scenario: Start dragging a floating toolbar. While it is held, the host loads a layout that docks that toolbar in a different orientation. The next drag frame still uses the old floating origin, size and orientation. Letting go over the workspace can commit that stale orientation and an offset based on the abandoned placement. A change to the dragged bar's placement should cancel or rebase the drag.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: live layout paired with a hold from a superseded placement
- confidence: sure

## A bar that loses float permission stays floating until the pointer moves again
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:138 (barRun)
- scenario: Tear off a floatable toolbar, stop the pointer over the workspace, then have the host turn off that bar's float permission while keeping its id and home dock. The dock continues rendering the floating preview from view.float, even though the resolved layout docks the bar and the bar no longer permits floating. The drag's live check passes because it only checks that the bar is offered and the dock is movable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/floatingLayer.tsx, packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
- size: function
- cause: stale preview survives a permission change
- confidence: sure

## A drop marker can jump to an earlier wrap line
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:227 (rowMark)
- scenario: In a wrapping row, let wide start bars fill the first line and end bars occupy the next line. Drag a toolbar into the open start side of that second line, before its first end bar. The drop joins the starts, but the marker is painted after the last start bar on the first line. The marker should identify the drop boundary on the line under the pointer, beside the end bar or at the start of that line.
- evidence: read
- severity: low
- fix:
- size: function
- cause: start/end grouping takes precedence over the marker's line
- confidence: sure

## Unequal toolbar widths shift the drop boundary away from the middle of the open gap
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:185 (dropAt)
- scenario: A 600 px row has a start bar spanning x=0–300 and an end bar spanning x=560–600. Drop a toolbar from another dock at x=400. It lands with the end bars because x=400 is closer to their center at 580 than to the start bar's center at 150. It should join the start bars because x=400 is in the start half of the open gap, whose midpoint is x=430.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compares bar centers instead of gap edges
- confidence: sure

## Keyboard moves can focus a nested toolbar's handle
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)
- scenario: Render an outer dock bar with a nested ToolbarDock before its own custom useDockHandle grip. Focus the outer grip and move it with Alt+ArrowDown. Refocusing queries for the first handle in the outer bar's slot and focuses the nested dock's grip. A second shortcut can now move a different toolbar. Focus should return to the grip for the bar that moved.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockContext.ts
- size: function
- cause: descendant selector crosses nested dock ownership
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

<!-- done: 6 findings, files read: 13 -->
