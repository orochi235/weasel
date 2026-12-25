## Wrapped vertical docks put far-end bars at the top of a new column
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:165 (wrapped row spring rule)
- scenario: A wrapping side dock has a column with several start bars and a far-end bar. When the far-end bar wraps immediately after the spring onto its own column, the auto inline margin acts horizontally, leaving the bar at the top instead of anchoring it to the bottom.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: horizontal auto margin reused on a column flex axis
- confidence: sure

## A wrapped drop can mark a different line from the pointer
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:176 (dropAt)
- scenario: In a wrapped row of start bars, hover past the last bar on the first line. The gap is computed on that line, but its global index then selects the first bar on the second line for the before marker. The preview should mark the gap on the first line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: marker selection discards the hit line
- confidence: sure

## Changing a bar's allowed docks mid-drag can emit a forbidden placement
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:89 (barRun)
- scenario: Start dragging a bar that can enter the top and left docks. While held, update its definition under the same id so it can only enter the top dock. Releasing on the left still calls onLayoutChange with the bar on the left. Reconciliation can then send the bar home even though the preview offered the left dock.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts
- size: function
- cause: drag retains the old bar permissions
- confidence: sure

## Reusing a previous layout object revives an expired optimistic move
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:77 (useDockDrag)
- scenario: Start with saved layout object A, move a bar, then have the host supply accepted layout object B. Restore A by reference from undo history. The old optimistic move reappears over A, so the undo fails to restore the displayed layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: optimistic state survives source changes and is matched only by identity
- confidence: sure

## Floating stack order puts explicit negative levels below unspecified levels
- where: packages/ui/src/components/ToolbarDock/layout.ts:83 (floatStack)
- scenario: Restore overlapping floating bars with one place carrying z: -1 and the other omitting z. The unspecified bar draws on top because it sorts as zero, although FloatPlace says bars without z stack below those with one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absent stack level is treated as zero
- confidence: sure

## A reordered destination row keeps its old drop geometry
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:90 (barRun)
- scenario: Hover immediately before A in a destination row ordered A then B. Have the host swap those bars under the stationary pointer and release. The preview still marks before A from the cached geometry, while spreadTarget resolves index zero against the new order and inserts before B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached geometry and live layout use different row orders
- confidence: sure

## Empty strips can intercept drops over a populated perpendicular dock
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:138 (tearStep)
- scenario: Drag a bar eligible for an empty left dock and a populated top dock, and hover the upper-left part of the top row. The empty left strip spans the full block dimension and wins hit testing before the populated row, so dropping over visible top-dock content sends the bar left.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: function
- cause: full-length perpendicular strips overlap populated rows
- confidence: sure

## Floating toolbar coordinates drift inside a scaled workspace
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:48 (floatHere)
- scenario: An app scales a workspace containing a ToolbarDock to 80 percent with a CSS transform. Alt+Enter floats a bar whose local x is 200 pixels by saving the 160-pixel screen-space distance as the CSS left coordinate. It moves toward the origin instead of staying where it was drawn. Pointer floating uses the same screen-space origin and deltas.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockPointer.ts
- size: design
- cause: viewport distances used as local placement coordinates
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

<!-- done: 8 findings, files read: 14 -->
