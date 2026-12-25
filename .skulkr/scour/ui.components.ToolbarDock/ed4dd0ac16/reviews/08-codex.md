## The story offers a left dock that its History toolbar cannot enter
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.stories.tsx:23 (BARS)
- scenario: Drag History from Top toward Left in Docked → Left is unavailable and the bar has no alternate destination. The example lists Left for History and describes moving bars between docks, but History omits the required `vertical: true`.
- evidence: read
- severity: low
- size: line
- cause: missing vertical capability in story configuration
- confidence: sure

## The drop marker can jump to another wrapped line
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:176 (dropAt)
- scenario: Drop after the last start bar on the first line of a wrapped row with more start bars on the second line → the index is computed on the first line, but rowMark draws the mark before the next bar on the second line. The preview should mark the gap under the pointer.
- evidence: read
- severity: low
- size: function
- cause: marker uses the full row without the hit line
- confidence: sure

## A drag can report a move the current bar no longer permits
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:88 (barRun)
- scenario: Start dragging a bar that can enter Left, then replace its descriptor with the same ID and remove its vertical capability. Release on Left → the drag uses the descriptor captured at press and reports a layout placing the bar in Left. The next reconciliation can send the bar home, but the host already received an invalid move.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockPointer.ts, packages/ui/src/components/ToolbarDock/dockTear.ts
- size: function
- cause: release checks dock IDs against current props but checks permissions against press-time props
- confidence: sure

## Release can apply a measured row index to a different row
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:90 (barRun)
- scenario: Start a drag toward the second row of a dock. Before release, the host inserts a new row at the top through its layout prop. Release at the measured second row's location → the dock applies row index 1 to the new layout and can insert into a different row than the one now under the pointer. The drag should refresh its target or cancel when the target layout changes.
- evidence: read
- severity: medium
- size: function
- cause: press-time geometry mixed with release-time row indices
- confidence: sure

## Empty side-dock drop strips can take drops over visible horizontal toolbars
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:114 (.empty[data-dock-edge='left'])
- scenario: With a populated Top dock and an empty Left dock, drag an eligible bar into the upper-left corner over a visible Top toolbar. Left's strip spans the full block axis and is tried ahead of measured rows, so the drop goes to Left. The strip should stop at the horizontal docks.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css, packages/ui/src/components/ToolbarDock/floatingLayer.tsx
- size: function
- cause: side strip spans the entire layer and overrides row hit testing
- confidence: sure

## A missed pointer release can drop a toolbar at a later hover location
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:99 (barRun)
- scenario: Drag over Top, release outside the document, then return over Left with no buttons down. Routing reports a missed release with the later hover coordinates, which the dock uses to commit a move to Left. It should use the last drag position for this ending.
- evidence: read
- severity: medium
- size: function
- cause: missed-release reason ignored
- confidence: sure

## Removing the change callback midway still leaves a local move
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:108 (barRun)
- scenario: Begin a drag with a callback, then rerender without onLayoutChange while movable stays true. Release on another dock → the local layout still moves and no callback observes it. A dock with the callback unset should stop accepting moves.
- evidence: read
- severity: medium
- size: line
- cause: drag liveness omits the callback required to begin
- confidence: sure

## Toolbar render callbacks run again on every drag frame
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:142 (drawsIn)
- scenario: Supply stable bar descriptors whose render functions prepare toolbar items before returning JSX. Drag one toolbar → every visible bar's render callback still runs for each dock view update, despite the documented stable bar object and orientation contract. Memoizing DockedBar only shields its own invocation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx, packages/ui/src/components/ToolbarDock/floatingLayer.tsx
- size: design
- cause: separate unmemoized render call for visibility
- confidence: sure

## A wrapped side dock can leave its end bars at the top of a column
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:166 (.dock[data-dock-wrap] > .row > .spring + .slot)
- scenario: Wrap a vertical dock so the first end bar wraps past its spring into a column of its own. The auto margin operates across the column, so that bar stays near the top instead of packing toward the bottom.
- evidence: read
- severity: medium
- size: line
- cause: wrapped end alignment always uses an inline margin
- confidence: sure

## Floating a toolbar in a scaled dock mixes screen and layout pixels
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:51 (floatHere)
- scenario: Put the dock in a preview scaled to 50% with CSS and float a bar whose slot is 200 layout pixels from the layer's left edge. The stored x is 100 from the screen rect and is applied as 100 layout pixels, so the bar jumps as it floats. Pointer travel and measured sizes likewise enter the floating placement calculation in screen units.
- evidence: read
- severity: medium
- size: design
- cause: viewport rectangles and pointer deltas used as layer-local coordinates
- confidence: sure

## An explicit negative z stacks below toolbars with no z
- where: packages/ui/src/components/ToolbarDock/layout.ts:84 (floatStack)
- scenario: Restore overlapping floating toolbars with one omitted z and the other explicitly assigned z = -1. The latter draws underneath the former, although FloatPlace specifies that a bar without z stacks below all bars with one.
- evidence: read
- severity: low
- size: function
- cause: absent stack rank treated as numeric zero
- confidence: sure

## Keyboard docking can move a floating bar ahead of a hidden start bar
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:111 (toggleFloat)
- scenario: In the home dock's last row, put visible A followed by hidden H, both start bars. Alt+Enter on floating F → the target index 2 counts the full row but spreadTarget treats it as a drawn index and inserts after A, producing A,F,H. When H reappears, F should be after H as the last start bar.
- evidence: read
- severity: low
- size: line
- cause: a full-row home target is expanded as a visible-row target
- confidence: sure

## An old unaccepted move reappears when its layout object is reused
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:77 (useDockDrag)
- scenario: Begin with a saved layout A, ignore a drag callback, then switch to saved layout B. Later switch back to the same A object → the ignored move appears again. The first source change should end the hold, so revisiting A draws its saved arrangement.
- evidence: read
- severity: medium
- size: line
- cause: held move is never cleared when the source changes
- confidence: sure

## Files read

packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
packages/ui/src/components/ToolbarDock/ToolbarDock.stories.module.css
packages/ui/src/components/ToolbarDock/ToolbarDock.stories.tsx
packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
packages/ui/src/components/ToolbarDock/barHosts.ts
packages/ui/src/components/ToolbarDock/dockContext.ts
packages/ui/src/components/ToolbarDock/dockDrop.ts
packages/ui/src/components/ToolbarDock/dockPointer.ts
packages/ui/src/components/ToolbarDock/dockTear.ts
packages/ui/src/components/ToolbarDock/floatingLayer.tsx
packages/ui/src/components/ToolbarDock/index.ts
packages/ui/src/components/ToolbarDock/layout.ts
packages/ui/src/components/ToolbarDock/testing/dockHarness.tsx
packages/ui/src/components/ToolbarDock/useDockDrag.ts

<!-- done: 13 findings, files read: 14 -->
