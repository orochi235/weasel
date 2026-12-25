## Wrapped side docks align the first end bar on the wrong axis
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:165 (wrapped end slot rule)
- scenario: A vertical dock enables wrap and its first end bar wraps into another column. The rule applies an automatic horizontal margin, leaving the bar at the top of that column instead of pushing it down toward the far end.
- evidence: read
- severity: medium
- size: line
- cause: horizontal auto margin on a column flex container
- confidence: sure

## An active drag can submit a placement that the host has since forbidden
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:90 (barRun)
- scenario: Start dragging a toolbar that can enter the left dock. While dragging, the host replaces the bar with the same ID and removes left from its allowed docks. Releasing on the left still sends the forbidden layout to onLayoutChange because the run keeps the old bar and only checks whether its ID remains present. Revoking float permission during a tear has the same problem.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts
- size: function
- cause: permissions captured at press
- confidence: sure

## Removing the layout callback mid-drag still moves the toolbar
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:108 (barRun)
- scenario: Start a drag with onLayoutChange set, then remove that prop while keeping movable enabled. Release over another slot. The run stays live and commit sets the optimistic layout even though movement is documented as disabled without the callback.
- evidence: read
- severity: medium
- size: line
- cause: drag liveness omits callback availability
- confidence: sure

## A layout update during a drag can redirect a drop to the wrong row
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:82 (barRun)
- scenario: Begin dragging toward the second row of a dock, then have the host insert a row ahead of it. Release over the original second row in its new position. Hit testing still uses the original row boxes, but the target index is applied to the updated layout, so the drop can land in a different row or miss entirely.
- evidence: read
- severity: medium
- size: design
- cause: frozen geometry applied to current row indices
- confidence: sure

## Empty side dock strips steal drops from occupied top and bottom rows
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:138 (tearStep)
- scenario: Drag a vertical-capable toolbar over the left end of an occupied top row when an eligible left dock is empty. Its strip spans the entire block axis, including the top row, and wins hit testing there. The bar goes into the left dock instead of the row under the pointer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css, packages/ui/src/components/ToolbarDock/floatingLayer.tsx
- size: function
- cause: empty strips overlap occupied rows and take priority
- confidence: sure

## The first drag frame cannot drop onto an empty dock strip
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:82 (barRun)
- scenario: Make a quick drag onto an empty eligible dock and release before the first drag render commits. lift queues the strip for rendering, but stepAt can only hit a strip that already has a DOM box. The release misses the empty dock and leaves the bar where it was or floats it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts
- size: design
- cause: hit regions depend on an asynchronous preview render
- confidence: likely

## Scrolling before lift offsets floating toolbar placement
- where: packages/ui/src/components/ToolbarDock/dockPointer.ts:70 (barRun)
- scenario: Press a floating toolbar, scroll the surrounding pane before the first movement that lifts it, then move and release. The measured starting place is already local to the scrolled layer, but stepAt subtracts only root movement since lift while tearStep calculates the delta from the original screen press. The bar's release position is offset by the scroll between press and lift.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts
- size: function
- cause: drag origin and scroll baseline sampled at different times
- confidence: sure

## The dock invokes every visible bar renderer during drag previews
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:141 (drawsIn)
- scenario: Supply a stable bar whose render callback maps a large toolbar configuration into elements. Move another bar. Each preview render calls the stable bar's callback again to test whether it draws, even though the memoized portal skips rendering. This defeats the documented guarantee that the callback runs only for a new bar object or orientation.
- evidence: read
- severity: low
- size: design
- cause: render callback used as a visibility probe
- confidence: sure

## Undo can bring back an optimistic move the host already superseded
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:77 (useDockDrag)
- scenario: Start with layout object A, move a toolbar, and have the host accept the resulting layout B. Undo by restoring the original object A from history. The old held move still points to A and becomes active again, so the user sees B after undo.
- evidence: read
- severity: medium
- size: function
- cause: superseded optimistic state retained by source identity
- confidence: sure

## Alt+Enter can insert a returned toolbar ahead of hidden start bars
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:110 (toggleFloat)
- scenario: A floating toolbar returns to a home row containing a visible start bar followed by a hidden start bar. homeTarget already returns an index in the full row, but spreadTarget interprets it as a visible index and inserts after the visible bar. When the hidden bar comes back, the returned toolbar sits ahead of it instead of after all the start bars.
- evidence: read
- severity: low
- size: line
- cause: full row index translated as a visible row index
- confidence: sure

## A wrapped-row drop indicator can appear on the next line
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:176 (dropAt)
- scenario: In a wrapped row, A is the last start bar of the first line and B is the first start bar of the second line. Drag a toolbar from another row just past A's midpoint on the first line. The hit test finds the gap after A, but rowMark puts the indicator before B on the second line, away from the pointer.
- evidence: read
- severity: low
- size: function
- cause: drop indicator uses row neighbors without the hit line
- confidence: sure

## An end group can lose its wrap alignment when its first bar is hidden
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:110 (ToolbarDock)
- scenario: In a wrapped top row, place two bars at the end and hide the first by returning null. When the second wraps, the hidden first bar still controls where the spring is emitted. If it returns null directly, the visible second bar becomes adjacent to the spring, but if it renders a component that returns null, its hidden slot breaks that adjacency and the wrapped bar starts at the near edge.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: function
- cause: automatic margin depends on a DOM sibling that can be hidden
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
