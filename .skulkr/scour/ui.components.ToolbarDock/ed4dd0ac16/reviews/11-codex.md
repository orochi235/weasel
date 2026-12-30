## A tall dock keeps a toolbar docked beyond the advertised tear distance
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:175 (tearStep)
- scenario: Drag a floatable toolbar in an 80 px-tall top row into the workspace until the pointer is 30 px past the row. The drag has crossed the 24 px tear distance, but dropAt still returns a new row because its reach is at least half the row height. The floating preview is suppressed, and release docks the bar in a new row instead of floating it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockDrop.ts
- size: function
- cause: The floating drag uses the ordinary new-row reach as a minimum instead of using the tear distance as its reach.
- confidence: sure

## Hiding a toolbar during a drag can change its saved placement
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:177 (tearStep)
- scenario: Begin dragging a floatable bar in a top dock, then have the host hide the dragged bar through a new render callback that returns null while other bars remain. The bar ceases to have a measured row. A later move through the workspace is treated as travel by a floating bar and release can write a floating placement, so the hidden toolbar returns somewhere other than its saved dock when it is shown again.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockPointer.ts
- size: function
- cause: Drag liveness checks the offered id but ignores loss of the rendered source, and lack of a measured row is treated as floating.
- confidence: sure

## An unrelated pointer click can be swallowed after a toolbar drag
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:135 (barRun)
- scenario: On a touchscreen with one finger dragging a toolbar, press a workspace button with a second finger. End the toolbar drag, then let the second finger up before the click guard expires. If the drag release generated no click, the guard consumes the button's click because it accepts any pointer id. The button should still activate.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The guard is installed without the drag pointer id.
- confidence: sure

## Floating toolbar descendants can paint above a toolbar with a higher stack order
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:67 (.floating)
- scenario: Float two toolbars so they overlap. Put a positioned status badge with z-index 2 inside the lower toolbar's custom content. The badge paints over the later, higher-z toolbar because the wrapper has z-index auto. The lower toolbar's badge should follow its toolbar's stack order.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Resting floating toolbars are ordered by DOM position without individual stacking contexts.
- confidence: sure

## Keyboard moves can focus a nested dock's handle
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)
- scenario: An outer toolbar renders a compact nested ToolbarDock before its own Bar. Focus the outer Bar's handle and move it to another row with Alt+Down. The host move blurs the outer handle and the focus restoration selects the first handle under the moved slot, which belongs to the nested dock. Focus should return to the outer handle that initiated the move.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Focus restoration queries descendants without checking dock ownership.
- confidence: sure

## Pointer drops miss dock rows in a vertically mirrored workspace
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:167 (dropAt)
- scenario: Put three 30 px top rows in a dock under an ancestor with transform: scaleY(-1). The first row now occupies the greatest client y and the last occupies the least. Drag a non-floating toolbar into the middle of another visible row. The in-row test uses the first row's start and the last row's end as increasing bounds, so it rejects the visible row and no reorder occurs.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts
- size: design
- cause: Hit testing assumes visual cross-axis coordinates increase in layout order.
- confidence: sure

## The geometry harness gives a hidden toolbar a full pointer slot
- where: packages/ui/src/components/ToolbarDock/testing/dockHarness.tsx:41 (box)
- scenario: Use the existing test fixture with File, a toolbar whose component returns null, and View in one row. The real stylesheet collapses the empty slot, putting View immediately after File. The harness counts the empty slot in rowSlots and places View at x=200 instead of x=100. A pointer test of reordering past a hidden bar uses different midpoint thresholds from the browser.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Geometry uses marked slots without filtering out empty hosts.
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

<!-- done: 7 findings, files read: 13 -->
