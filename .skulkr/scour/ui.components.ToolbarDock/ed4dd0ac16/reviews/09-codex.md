## ToolbarDock invokes a bar renderer again on every drag frame
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:141 (drawsIn)
- scenario: A caller builds its toolbar buttons by mapping an action list in render. While any bar is dragged, the parent calls render for each docked bar to decide if it draws, discarding the resulting elements. The memoized portal component also calls render on mount. This defeats the documented render-once and drag-frame memoization behavior for the renderer itself.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/floatingLayer.tsx
- size: design
- cause: visibility probe invokes the renderer outside the memoized portal
- confidence: sure

## Wrapped side docks fail to push end bars down on their own line
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:166 (.dock[data-dock-wrap] > .row > .spring + .slot)
- scenario: A wrapped left dock has enough start bars to fill its first column and a short end bar wraps into the next one. The auto inline margin acts across the column. Without the spring on its line, the end bar sits at the top instead of the bottom.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: auto margin on the cross axis
- confidence: sure

## A hidden first end bar defeats the wrapped end alignment rule
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:165 (.dock[data-dock-wrap] > .row > .spring + .slot)
- scenario: A wrapped top dock has two end bars and the first renders null. When the second wraps onto its own line, it loses the auto margin because the preceding spring is absent from that line and the hidden first bar either has the adjacent slot or leaves its spring on the prior line.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
- size: function
- cause: end alignment depends on fixed DOM adjacency and which line contains the spring
- confidence: likely

## Drag release can commit against obsolete row geometry
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:82 (stepAt)
- scenario: While a drag is active, the host replaces the layout and inserts a row above the highlighted destination. Release applies the old numeric row index to the new layout, inserting into a different row from the one the pointer indicates.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: frozen hit boxes combined with current row indices
- confidence: sure

## A drag keeps permissions that the host revoked
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:133 (tearStep)
- scenario: Start moving a floating-capable bar toward an empty side dock, then have the host replace the bar with the same id and remove that dock from its allowed list. Release over its strip emits the now-forbidden placement. The dock can reconcile it elsewhere even though the callback already received the invalid layout.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockPointer.ts
- size: function
- cause: captured bar permissions and frozen empty-target eligibility
- confidence: sure

## Removing onLayoutChange mid-drag still moves the toolbar
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:108 (barRun)
- scenario: The host removes the callback while a drag is in progress, leaving movable and the bar in place. Release still updates the held layout even though the handle has ceased to allow new moves.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: live predicate omits callback availability
- confidence: sure

## Removing a controlled layout can revive an obsolete optimistic move
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:77 (useDockDrag)
- scenario: Move a bar with layout undefined, then have the host accept the move with a layout object. Later clear that prop to return to the default arrangement. The first move appears again because its stored source was undefined.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: expired hold remains stored
- confidence: sure

## Empty docks on perpendicular edges overlap at the corners
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:121 (emptyDropAt)
- scenario: A floating bar can enter an empty top dock and an empty left dock. Both full-length strips cover the upper-left corner. A release there picks whichever dock occurs first in the input list, even when the other strip is painted on top.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: function
- cause: overlapping strip geometry and first-hit selection
- confidence: sure

## Wrapped-row drop markers can jump to the next line
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:206 (rowMark)
- scenario: Drag a bar into the gap after the last start bar on the first line of a wrapped row that has more start bars on the next line. The computed insertion index is valid, but the marker is drawn before the first bar on the next line, away from the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: marker selection discards the hit line
- confidence: sure

## A missed release drops at the next unpressed pointer position
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:100 (barRun.end)
- scenario: Drag toward a dock, release outside the browser, then return over a different dock with no buttons held. The control dispatcher synthesizes a missed release from that later movement. The toolbar treats the later position as the release and can land in the unrelated dock instead of settling at its last drag position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missed release reason ignored
- confidence: sure

## Floating a toolbar in a scaled dock changes its position
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:48 (floatHere)
- scenario: Put ToolbarDock inside an ancestor with transform scale(0.5). Alt+Enter on a toolbar 200 local pixels from the floating layer's left produces a viewport delta of 100, which the floating renderer uses as 100 local pixels and displays half as far from the edge. Dragging a floating bar has the same mismatch between screen travel and local placement.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockPointer.ts
- size: function
- cause: viewport measurements used as local coordinates
- confidence: sure

## Docking with Alt+Enter can put a bar ahead of hidden start bars
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:110 (toggleFloat)
- scenario: The home dock's last row contains a visible start bar followed by a hidden start bar. Alt+Enter should append the floating bar to the start group. The home target already counts both bars, but spreadTarget translates it as a drawn index and inserts after the last visible bar. When the hidden bar reappears, it is after the newly docked one.
- evidence: read
- severity: low
- fix:
- size: line
- cause: full-layout index passed through drawn-index translation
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

<!-- done: 12 findings, files read: 14 -->
