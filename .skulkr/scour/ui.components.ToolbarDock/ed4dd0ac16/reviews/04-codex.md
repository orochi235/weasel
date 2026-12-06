## Rendering a placed bar on the server throws
- where: packages/ui/src/components/ToolbarDock/barHosts.ts:27 (useBarHosts)
- scenario: Server-render a ToolbarDock with a bar eligible for its top dock → the render calls `hosts.host(id)`, which reads the undefined Node.js `document`; the workspace should render without requiring a DOM.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
- size: design
- cause: DOM portal hosts created during render
- confidence: sure

## A hidden end group leaves a gap in its row
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:109 (ToolbarDock)
- scenario: Put two visible bars in a top row with the second in `atEnd`, then make the second bar's render return null → the spring remains a flex child, so the gap between the first bar and the spring still takes space from the first bar in a squeezed row; the hidden bar should take no room.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: function
- cause: unconditional spring for hidden end group
- confidence: sure

## Development warnings retain every invalid bar ID
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:36 (warnNowhere)
- scenario: A development or embedded preview session repeatedly mounts and removes toolbars whose IDs derive from changing configuration and whose only dock is unavailable → the module-level warning map retains every invalid ID after unmount and after correction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level warning cache
- confidence: sure

## A drag can overwrite a layout supplied before release
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:142 (useDockDrag)
- scenario: Drag bar A to a candidate slot, then let the host move bar B or remove the target dock before releasing without a further pointer move → release emits the complete layout cached on the preceding move and can undo the host's change or contain the removed dock. The drag should resolve against the current configuration or cancel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached result committed after configuration changes
- confidence: sure

## Release coordinates are ignored when committing a drag
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:142 (useDockDrag)
- scenario: Start a drag over the original row and release over another row with no intervening pointermove at the release position → the last move's target wins. If the pointerup itself crosses the threshold, startThresholdDrag calls onStart and onEnd without onMove, leaving next null even for a valid release target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target computed only on pointermove
- confidence: sure

## Same-edge docks can make an empty dock unreachable by pointer
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:95 (emptyDropAt)
- scenario: Offer two empty top docks, both eligible for the dragged bar → both strips have identical bounds, and find always returns the first across the entire edge. If a filled top dock is eligible and covers the strip, its row wins every hit before the empty test runs. Each offered dock needs a reachable target.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/floatingLayer.tsx, packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: design
- cause: empty targets have indistinguishable geometry
- confidence: sure

## Keyboard traversal enters rows made entirely of hidden bars
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:205 (keyTarget)
- scenario: A top dock has a visible first row, a second row whose only bar draws null, and a visible third row → Alt+Down from the first row moves the bar into the hidden row instead of to the next drawn row. The move creates a visible row where keyboard traversal should step over hidden content.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cross-row traversal keeps empty logical rows
- confidence: sure

## Fractional target rows throw in the public move helper
- where: packages/ui/src/components/ToolbarDock/layout.ts:177 (moveBar)
- scenario: Pass a dynamically calculated row of 0.5 for a dock with two rows and omit newRow → Math.max leaves 0.5 as an array property lookup and the call throws on undefined.splice. Row coordinates need consistent integer handling across the existing-row and new-row paths.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked numeric array index
- confidence: sure

## CSS-directed RTL rows show drop markers on the wrong side
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:189 (drop-marker selectors)
- scenario: Set direction: rtl through the ToolbarDock className while the document direction is LTR, then drag to the logical start of a horizontal row → hit testing uses computed RTL direction but the :dir(rtl) rule only follows document directionality, so the marker appears on the opposite side from the insertion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: CSS markers and pointer logic read different direction sources
- confidence: sure

## Removing bars leaves their handler objects cached
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:200 (useStableHandlers)
- scenario: Keep a movable dock mounted while switching among documents that supply distinct toolbar IDs → every previously placed bar's handler object and closures stay in the map even after the host and bar are removed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: handler cache has no removal path
- confidence: sure

## An outer dock treats nested docks as its own drop targets
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:85 (measureDocks)
- scenario: Embed a ToolbarDock with a filled "top" dock inside the workspace of another ToolbarDock that also offers "top" → dragging an outer toolbar over the inner toolbar can move it into the outer top dock based on the inner row's position and index. Only the outer dock's own rows should determine its drop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts, packages/ui/src/components/ToolbarDock/useDockDrag.ts
- size: design
- cause: descendant queries cross component ownership boundaries
- confidence: sure

## Custom dock handles lose keyboard focus when their bars change rows
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)
- scenario: Render a custom focusable element spreading the public useDockHandle().props and use Alt+Down to move to another row → reparenting blurs the element, and refocus finds only elements with the built-in Bar lead attribute, which the public hook never supplies.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockContext.ts
- size: function
- cause: focus recovery relies on a private Bar marker
- confidence: sure

## Keyboard direction follows the handle's text direction instead of the row
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:176 (useDockDrag)
- scenario: Keep the dock row LTR but give a custom handle dir="rtl" for its label → Alt+Right moves toward the row's left, while a pointer drop on the right follows the row's LTR order. Keys should follow the layout direction used to place the bars.
- evidence: read
- severity: low
- fix:
- size: function
- cause: direction measured on the handle
- confidence: sure

## Disabling movement during a drag still allows the drop
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:80 (ToolbarDock)
- scenario: Start moving a toolbar, then switch movable to false while leaving onLayoutChange set, such as when the user locks the workspace chrome → the original pointer session keeps updating the drag and commits on release even though movement is now disabled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/useDockDrag.ts
- size: function
- cause: movable gates handle rendering but never the active session
- confidence: sure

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

<!-- done: 14 findings, files read: 12 -->
