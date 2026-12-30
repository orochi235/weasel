## A hidden toolbar can still be moved by releasing its old drag
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:138 (barRun)
- scenario: Begin dragging a toolbar and let the host hide it by replacing its render callback with one returning null while retaining its id, as ToolbarDock documents. The drag stays live, and releasing over another dock commits the move. Showing the toolbar again reveals it in a different dock even though it disappeared before the drop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx, packages/ui/src/components/ToolbarDock/dockDrop.ts
- size: function
- cause: drag liveness checks offered ids without checking visibility
- confidence: sure

## Keyboard moves can send focus into a nested dock
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)
- scenario: A custom outer toolbar renders an inner ToolbarDock before its own useDockHandle grip. Move the outer toolbar by keyboard using its grip. Refocusing scans the entire outer toolbar subtree and focuses the inner dock's first grip, so the next shortcut acts on the inner toolbar.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockDrop.ts
- size: line
- cause: refocus selector ignores dock ownership
- confidence: sure

## A dock with no layout callback still offers active-looking move grips
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:139 (ToolbarDock)
- scenario: Render with movable enabled and omit onLayoutChange, which is optional. Every grip still enters the tab order as a Move toolbar button, advertises Alt+arrows, and blocks touch scrolling where a contact starts on it. Both move paths decline the input, so the advertised command cannot run.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/dockContext.ts
- size: line
- cause: handle availability and move availability use different conditions
- confidence: sure

## Floating toolbar content can paint above a toolbar with a higher stack order
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:67 (.floating)
- scenario: Overlap two floating toolbars. Give a positioned child of the lower toolbar a positive z-index, for example a custom toolbar's open inline popup. The lower wrapper has auto z-index and establishes no stacking context, so its child paints and receives input above the higher toolbar despite the higher FloatPlace.z.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/floatingLayer.tsx
- size: line
- cause: floating wrappers rely on DOM order without isolating descendant stacking
- confidence: sure

## Keyboard announcements can describe a move the controlled host rejected
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:140 (useDockDrag)
- scenario: A host validates moves and responds to a veto by passing a fresh copy of its previous layout. Press Alt+Right on the first of two bars. The fresh layout clears the optimistic move, leaving the bar first, but the live region still announces its proposed second position.
- evidence: read
- severity: low
- size: function
- cause: announcement is derived from the proposed layout before controlled reconciliation
- confidence: sure

## Adjacent empty strips both claim their shared pointer coordinate
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:145 (emptyDropAt)
- scenario: Drag to the shared boundary between two empty top docks. With 24px strips starting at y=0 and y=24, release at y=24. The first strip accepts its bottom edge as well as the second strip accepting its top edge, so the first dock wins at the beginning of the second strip.
- evidence: read
- severity: low
- size: line
- cause: both ends of each hit interval are inclusive
- confidence: sure

## The shared dock harness gives far-end bars start-packed geometry
- where: packages/ui/src/components/ToolbarDock/testing/dockHarness.tsx:40 (box)
- scenario: Use setup with top row [file, view] and atEnd containing view. A browser packs view against the far end of the row, while the harness places it directly after file at x=100–200. A drag to x=175 therefore crosses view's midpoint in the harness even though the browser still sees an open gap before view.
- evidence: read
- severity: low
- size: function
- cause: geometry mock uses the full row index for both start and end groups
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
