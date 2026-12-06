## A sole hidden end-packed bar leaves a spring in its row

- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:108 (ToolbarDock)
- scenario: The last visible bar in a row precedes an end-packed bar whose renderer returns null → the row still has a flex child for the end-packed segment, so the visible bar keeps a gap beside an invisible bar. An entirely hidden end-packed row also retains that child.
- evidence: read
- severity: low
- fix:
- size: function
- cause: spring inserted before checking whether the end-packed segment is visible
- confidence: sure

## Development warnings retain every invalid bar ID for the life of the module

- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:36 (warnNowhere)
- scenario: In development, opening and closing workspaces with document-specific bar IDs and a missing configured dock → each invalid ID adds an entry that survives unmount and is never evicted. The warning cache grows with every distinct ID seen.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-scope warning cache
- confidence: sure

## An across-row shortcut stops in a hidden row

- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:205 (keyTarget)
- scenario: The top dock has three rows containing A, hidden B, and C respectively. Press Alt+Down on A → the destination is B's invisible row, moving A into that row where it still looks like the first visible row. The shortcut should step over B's hidden row and reach C's row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: adjacent logical row chosen without skipping empty drawn rows
- confidence: sure

## Multiple empty docks on the same edge share an indistinguishable drop strip

- where: packages/ui/src/components/ToolbarDock/dockTear.ts:94 (emptyDropAt)
- scenario: An app offers two empty bottom docks with distinct IDs and lets a bar enter both. Drag the bar along their edge → the two full-width strips overlap exactly and the first match wins at every point. The user cannot drop the bar into the second dock.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/floatingLayer.tsx, packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: design
- cause: empty drop geometry distinguishes edges only
- confidence: sure

## A nested workspace dock supplies drop targets to its enclosing dock

- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:85 (measureDocks)
- scenario: Put a ToolbarDock around the workspace of another ToolbarDock and use the ID "top" in both. Drag an outer toolbar over the inner top dock → the inner dock's measured rows can produce a target for the outer "top", even though the pointer is over a different toolbar system.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts, packages/ui/src/components/ToolbarDock/useDockDrag.ts
- size: design
- cause: descendant queries have no owning-dock boundary
- confidence: sure

## A bar released after a layout update can restore an obsolete layout

- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:142 (useDockDrag)
- scenario: Drag A over a target, then let the host add B or remove the target dock before pointerup, with no further pointermove. Release → the callback receives the cached layout from the last pointermove and can overwrite the intervening update. A move should respect the current bars and allowed docks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release commits a complete layout cached from an earlier move
- confidence: sure

## A fast drag can end without applying the release position

- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:142 (useDockDrag)
- scenario: Deliver a press and a pointerup beyond the drag threshold without a pointermove, as can happen during a quick flick. The threshold helper activates at pointerup, but the dock has no computed target and swallows the click without moving the bar. If a move was delivered, the dock still uses its location even when pointerup lands somewhere else.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target is computed only on pointermove
- confidence: sure

## A custom dock handle loses keyboard focus when its bar changes rows

- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)
- scenario: Render a custom toolbar with an element that spreads all props from the exported useDockHandle hook. Focus it and press Alt+Down to move across rows → moving the host DOM node blurs the handle, and the focus-restoration query only finds the private marker supplied by the built-in Bar. The custom handle stops receiving the next shortcut.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockContext.ts
- size: function
- cause: focus lookup depends on a marker absent from public handle props
- confidence: sure

## Bar handlers accumulate after dynamic bars are removed

- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:205 (useStableHandlers)
- scenario: Keep a movable ToolbarDock mounted and open documents with distinct IDs for their context-specific toolbars. Each toolbar adds two closures and an ID to the handler cache. Closing the document removes the bar and its portal host but keeps the handler entry for the dock's lifetime.
- evidence: read
- severity: low
- fix:
- size: function
- cause: handler cache never pruned
- confidence: sure

## An enclosing side dock turns nested top and bottom rows vertical

- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:141 (.left .row and .right .row)
- scenario: Render a ToolbarDock with a horizontal top row inside a toolbar in another ToolbarDock's left dock → the outer side dock's descendant selector applies column layout to the nested top row. Its bar renderers still receive horizontal orientation and its measurement code still expects a horizontal row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: side-dock CSS reaches rows and slots owned by nested docks
- confidence: sure

## Rendering a populated ToolbarDock on a server throws

- where: packages/ui/src/components/ToolbarDock/barHosts.ts:27 (useBarHosts)
- scenario: Render a page containing the dock with React's renderToString in Node and supply one placed toolbar → slot or portal construction calls document.createElement during render and throws before the workspace can produce HTML.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
- size: design
- cause: portal host allocated from the browser DOM during render
- confidence: sure

## A custom handle can scroll the page instead of moving its toolbar on touch

- where: packages/ui/src/components/ToolbarDock/dockContext.ts:44 (useDockHandle)
- scenario: Spread the public hook's handle props on a custom toolbar element in a vertically scrollable page, then swipe vertically to tear off or reorder the bar. The handle has the browser's default touch action, so the browser can take the gesture for scrolling and cancel the pointer session. The built-in Bar gets touch-action suppression from its own stylesheet.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: public handle props omit the touch-action needed by the drag
- confidence: sure

## Layout reconciliation can place a newly added bar ID twice

- where: packages/ui/src/components/ToolbarDock/layout.ts:141 (resolveLayout)
- scenario: Merge two contributed bar lists that both declare "tools", with the first allowed in top and the second in bottom, and pass the result without a stored layout. Both entries get home placements because the fallback loop never records its first placement. The rendered dock has two slots with the same bar ID and one portal host that can attach to only one of them, violating the resolver's documented at-most-once placement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback placement fails to update the placed set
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

<!-- done: 13 findings, files read: 12 -->
