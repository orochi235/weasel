## Rendering a populated ToolbarDock on the server throws
- where: packages/ui/src/components/ToolbarDock/barHosts.ts:27 (useBarHosts)
- scenario: Render a route with a ToolbarDock containing a valid bar via React's server renderer. Creating a slot ref or portal host reads the browser-only document during render, throwing before the workspace can render. The component should defer portal host creation to the client and allow the workspace to render on the server.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
- size: design
- cause: portal hosts allocated during render
- confidence: sure

## A hidden end-packed bar still leaves a gap in its row
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:108 (ToolbarDock)
- scenario: Put a visible bar at the start of a row and a bar whose render returns null at the end. The end bar still contributes the spring flex item, which adds a gap beside the visible bar and can reduce its available width enough to trigger overflow. Hiding the bar should release all its space.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: function
- cause: spring derived from hidden layout entries
- confidence: sure

## Warnings for unusable bars retain IDs across dock unmounts
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:46 (warnNowhere)
- scenario: In development, mount and unmount docks for successive documents, each contributing a unique ID for a non-floating bar whose saved dock is unavailable. Each ID and its warning signature stay in the module-level map indefinitely. Warning deduplication should release those entries or bound the cache.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level warning map
- confidence: sure

## Release commits the last move coordinates instead of the release coordinates
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:142 (useDockDrag)
- scenario: Start dragging a floating toolbar over open space, then release over a dock at coordinates the last pointermove did not reach. The end callback ignores the pointerup event and commits the last floating position. A press followed directly by a release beyond the threshold also activates the drag without producing any move to commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drop calculated only on pointermove
- confidence: sure

## A pending drop can overwrite a layout update received before release
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:145 (useDockDrag)
- scenario: Drag A until there is a valid drop, then let the host add bar C or move another bar before releasing without another pointermove. The cached next layout predates the update, but commit associates it with the current host layout and emits it. A host accepting the result can lose its intervening changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached drag result has no layout revision check
- confidence: sure

## A dock can accept a drag after the host revokes that permission
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:134 (useDockDrag)
- scenario: During a drag, update the dragged bar's allowed docks to remove the destination while retaining its ID. Subsequent pointer moves still use the bar captured on pointerdown. The move is shown and emitted even though the new configuration forbids it. Removing the destination dock mid-drag similarly leaves its measured rectangle in the target list.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag snapshots permissions and dock topology
- confidence: sure

## Handler cache retains every bar ID ever mounted in a long-lived dock
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:205 (useStableHandlers)
- scenario: Keep a movable dock mounted while opening documents with different document-specific toolbar IDs. Removed bars' handler pairs remain in the map for the lifetime of the dock. Removing the bars should also make their cached handlers eligible for collection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: handler cache has no eviction
- confidence: sure

## Alt+arrows stop at rows occupied only by hidden toolbars
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:205 (keyTarget)
- scenario: In a top dock, put visible A in the first row, hidden H in the second, and visible B in the third. Alt+Down on A moves it into H's row on the first press. A still appears above B, and the announcement still counts A as row one. Moving down should step over the invisible row to B's row, leaving H's row intact.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard navigation steps through zero-visible-bar rows
- confidence: sure

## An inner ToolbarDock can hijack drop targeting in its parent dock
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:85 (measureDocks)
- scenario: Put a ToolbarDock in another ToolbarDock's workspace and give both a dock named top. Drag an outer toolbar over the inner top row. The outer drag measures the inner row as another instance of its own top dock, then applies the inner row's position to its own layout. The outer dock should use only its own drop geometry and bar visibility.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts, packages/ui/src/components/ToolbarDock/useDockDrag.ts, packages/ui/src/components/ToolbarDock/ToolbarDock.tsx
- size: design
- cause: descendant queries ignore dock ownership
- confidence: sure

## Only the first of two empty docks on the same edge can receive a drop
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:95 (emptyDropAt)
- scenario: Declare two empty top docks and drag a toolbar that is allowed in both. The strips have identical bounds, and the first match always wins. Both declared destinations need distinct hittable regions.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/floatingLayer.tsx, packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: design
- cause: same-edge strips share a rectangle
- confidence: sure

## Custom handles lose focus after an Alt+arrow move
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:94 (useDockDrag)
- scenario: Spread the public useDockHandle props onto a custom toolbar lead and use Alt+Down to move between rows. The host DOM moves and blurs the lead. The focus repair searches only for Bar's private lead attribute, which the hook does not return, so the next arrow press no longer reaches the moved handle.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/dockContext.ts
- size: function
- cause: focus restoration depends on a private Bar marker
- confidence: sure

## Recreating the bars array discards a pending move even when the layout prop is unchanged
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.tsx:73 (ToolbarDock)
- scenario: Use a stable layout prop, declare bars inline, and have onLayoutChange save asynchronously while updating a saving indicator immediately. The rerender creates a new resolved layout from the unchanged prop. useDockDrag treats it as host acknowledgment, so the toolbar jumps back until the save returns. The documented hold should last until a new layout prop arrives.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/useDockDrag.ts
- size: design
- cause: hold keyed by derived layout identity
- confidence: sure

## A populated dock can cover the entire drop zone for another dock on its edge
- where: packages/ui/src/components/ToolbarDock/dockTear.ts:106 (tearStep)
- scenario: A populated top dock is taller than the empty strip for a second top dock. Its full-width row covers the strip. Every point on the second dock's visible strip resolves to the populated dock before the empty strip is tested, so the second dock cannot receive a pointer drop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/floatingLayer.tsx, packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: design
- cause: overlapping row and strip geometry with row precedence
- confidence: sure

## A keyboard move between docks can produce no live announcement
- where: packages/ui/src/components/ToolbarDock/dockDrop.ts:245 (placeWords)
- scenario: With Top and Bottom both allowed for a bar and both otherwise empty, press Alt+Down to move it to Bottom, then Alt+Up to return it to Top. Both moves produce the identical row-one, position-one string. The second move changes no live-region text, and the first message does not identify the destination.
- evidence: read
- severity: low
- fix:
- size: function
- cause: announced positions omit dock identity
- confidence: sure

## CSS-only RTL puts the horizontal drop marker on the wrong side
- where: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css:189 (horizontal drop markers)
- scenario: Give a ToolbarDock an inherited CSS direction of rtl while leaving the document's HTML direction LTR. Flex layout and drop measurement use the computed direction, so a before drop is to the target's right. The :dir(rtl) selectors use HTML directionality, leaving the marker on the left. The start and end row markers have the same mismatch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: marker and hit testing use different sources of direction
- confidence: sure

## Numeric bar IDs cannot be raised in the floating stack by moving them
- where: packages/ui/src/components/ToolbarDock/layout.ts:170 (moveBar)
- scenario: Float bars with IDs "1" and "2" and drag an exposed part of "1" so it overlaps "2". moveBar deletes and reinserts the moved bar to put it last in the floating stack, but JavaScript always enumerates those integer keys numerically. The moved bar remains behind "2", whereas a move with ordinary string IDs raises it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/floatingLayer.tsx, packages/ui/src/components/ToolbarDock/dockDrop.ts
- size: design
- cause: stacking order encoded in object enumeration
- confidence: sure

## The lab gives the wrong reorder shortcut on Windows and Linux
- where: packages/ui/src/components/ToolbarDock/lab/ToolbarDock.stories.tsx:68 (DockLab)
- scenario: Follow the lab's Cmd-drag instruction on a non-Apple platform. The Arrange bar's reorder handler looks for Ctrl-drag on that platform, so the demonstrated gesture does not reorder anything.
- evidence: read
- severity: low
- fix:
- size: line
- cause: platform-specific shortcut hardcoded in demo
- confidence: sure

## Custom dock handles can scroll the page instead of dragging on touch
- where: packages/ui/src/components/ToolbarDock/dockContext.ts:44 (useDockHandle)
- scenario: Spread useDockHandle props onto a custom lead inside a vertically scrollable page. Drag down with a finger to move a top toolbar. The lead retains default touch behavior, allowing the browser to start scrolling and cancel the pointer session. The built-in Bar disables that behavior through its own lead CSS, but the exported handle neither supplies it nor documents the requirement.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ToolbarDock/ToolbarDock.module.css
- size: function
- cause: touch-action is only applied by the built-in lead
- confidence: sure

## moveBar throws for a non-integer row inside a dock's row range
- where: packages/ui/src/components/ToolbarDock/layout.ts:180 (moveBar)
- scenario: Call the exported moveBar with a row derived from dividing a pointer offset by a row height, such as 1.5 in a three-row dock. The existing-row path reads rows[1.5] and calls splice on undefined. The new-row path accepts the same input via splice's integer coercion. Row inputs should have a consistent normalization or validation rule.
- evidence: read
- severity: low
- fix:
- size: line
- cause: row clamped without checking that it is an integer
- confidence: sure

## Drop hit testing stays at the old screen position after scrolling during a drag
- where: packages/ui/src/components/ToolbarDock/useDockDrag.ts:124 (useDockDrag)
- scenario: Start dragging a toolbar in a scrollable editor, use the wheel or trackpad to scroll the editor while holding the drag, then move over a dock row at its new screen position. The hit test still uses rectangles captured before the scroll and can miss the row or choose the row formerly there. Targets should follow the current rectangles.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ToolbarDock/dockTear.ts
- size: function
- cause: screen-space hit boxes measured only at drag start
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

<!-- done: 20 findings, files read: 12 -->
