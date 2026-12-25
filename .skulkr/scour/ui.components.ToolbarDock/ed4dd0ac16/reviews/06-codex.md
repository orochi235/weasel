## Wrapped side docks apply far-end alignment on the wrong axis
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:165 (.spring + .slot)
- scenario: In a wrapping left dock, an end bar wraps into a second column without the spring. The rule sets an inline auto margin, so the column's bar remains at the top instead of packing against the bottom.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: horizontal margin reused for a vertical row
- confidence: sure

## A hidden first end bar can strand the next wrapped end bar at the start
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:110 (ToolbarDock)
- scenario: A top row has a start bar, an end bar whose component returns null, and another end bar that wraps onto a line without the spring. The hidden slot remains a DOM sibling between the visible slot and the spring, so the adjacent-sibling auto-margin rule misses the visible end bar.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: function
- cause: DOM adjacency used as visible adjacency
- confidence: sure

## Render callbacks run for every dock drag update
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:141 (drawsIn)
- scenario: A stable bar object has a render callback that builds its buttons from an action list. Dragging another toolbar calls that callback on each preview update, even though DockBar documents redraw only for a new bar object or orientation. Memoizing DockedBar only avoids the portal's second call.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/floatingLayer.tsx
- size: design
- cause: render callback used as a visibility probe
- confidence: sure

## Revoked docking and floating permissions still apply to an active drag
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:89 (barRun)
- scenario: Start dragging a toolbar that can enter the left dock, then replace its bar spec with one restricted to the top before releasing over the left dock. The run stays live by id and uses the captured bar and edge, so it emits a left-docked layout the host's current rules disallow. Revoking float during the drag likewise permits a floating commit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts
- size: function
- cause: drag captures permissions and only rechecks ids
- confidence: sure

## A layout update mid-drag makes the drop use stale row and slot indices
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:90 (barRun)
- scenario: While dragging over the second row of a dock, the host removes the first row through a layout update. The preview still targets row 1 from the lift measurement, so releasing over the same visible row appends a new row or inserts into the wrong row of the latest layout.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: snapshot geometry applied to a different layout
- confidence: sure

## A missed mouse release can dock the bar at a later hover location
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:100 (barRun)
- scenario: Move a toolbar over a dock, release outside the page where pointerup is missed, and re-enter over another dock with no button down. Routing's missed-release position comes from the re-entry move. The dock commits there instead of using the last reported drag position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missed release treated as a measured release
- confidence: sure

## An empty side-dock strip steals drops onto a filled top dock
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:138 (tearStep)
- scenario: Drag a bar that can enter a populated top dock and an empty left dock over the leftmost pixels of a top-row toolbar. The left strip spans the full block axis, including the top dock's row, so the strip wins and the bar goes left. The populated row under the pointer should win.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: function
- cause: full-height strip tested before occupied rows
- confidence: sure

## Floating a toolbar inside a scaled dock changes its apparent position
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:47 (floatHere)
- scenario: In a dock scaled to 0.5 with CSS, Alt+Enter on a toolbar 200 local pixels from the layer's left edge records x=100 from the screen rectangles. Floating placement uses that as 100 local pixels, so the bar jumps to 50 screen pixels from the edge. Pointer travel and lift placeholders also use unconverted screen dimensions.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockPointer.ts
- size: function
- cause: viewport pixels reused as containing-block pixels
- confidence: sure

## Drop marker can appear on a different wrapped line than the pointer
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:176 (dropAt)
- scenario: A wrapped top row has start bars A and B on its first line and C on its second. Hover in the first line immediately after B. Hit testing computes the slot after B, then marks before C on the second line. Releasing indicates the same logical gap, but the preview should mark it on the line being targeted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: line-local hit translated to a row-wide marker
- confidence: sure

## Resetting the layout prop can resurrect an already superseded move
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:77 (useDockDrag)
- scenario: Start with layout undefined, accept a toolbar move by supplying its layout, then reset to defaults by passing undefined again. The original optimistic move is still stored against undefined and overrides the defaults. The hold should expire once the host first supplies a different layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: superseded hold never cleared
- confidence: sure

## Floating stack ignores the documented priority of explicit negative z
- where: packages/ui/src/components/ToolbarDock/layout.ts:83 (floatStack)
- scenario: Two overlapping toolbars have a stored stack with one unranked and the other explicitly at z=-1, a finite layer rank accepted by resolveLayout. The unranked bar covers the ranked bar because missing z is treated as zero, although FloatPlace documents that unranked bars stack below ranked bars.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing stack rank conflated with zero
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

<!-- done: 11 findings, files read: 14 -->
