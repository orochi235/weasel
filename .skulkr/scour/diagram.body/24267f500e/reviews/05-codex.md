## Editing a row below an empty header collapses its header layout
- where: packages/diagram/src/bodyRelayout.ts:151 (relayoutBodies)
- scenario: Build a node with an empty header title, an aside, and an editable label below it. The builder omits the empty title node. Editing the label reconstructs row zero as a slot and restacks the other rows as if there were no header. The persisted header still paints and the aside keeps its old position, while the rows should remain below the header.
- evidence: read
- severity: medium
- size: function
- cause: missing text node takes precedence over recorded header
- confidence: sure

## Adding a slot or external port label makes divider rules disappear
- where: packages/diagram/src/bodyRules.ts:9 (bodyRules)
- scenario: Build a node with a divider between a title and an image slot. bodyLayoutOf saves the divider in fixed.rows, but bodyRules only reads body.dividers, so the separator never paints. A node with a labeled perimeter port takes the same path.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRules.ts, packages/diagram/src/bodyRelayout.ts
- size: design
- cause: divider painter ignores fixed body records
- confidence: sure

## A multiline header aside gets only the title's line height
- where: packages/diagram/src/body.ts:146 (headerBand)
- scenario: Use a one-line title with an aside such as `Draft\nInternal`. The aside is measured for width alone. Its two lines are given the title's one-line box and the band also stays at one line, so the aside cannot fit in the band above the next row.
- evidence: read
- severity: medium
- size: design
- cause: shared title and aside vertical metrics
- confidence: sure

## A multiline field can be shorter than the text it paints
- where: packages/diagram/src/body.ts:161 (measureRow)
- scenario: Use a field with the label `Build\nstatus` and the value `OK\nAwaiting approval`. buildBody paints three lines as one string, but measureRow gives the field two lines of height, the maximum of the label and value heights. The last line has no room at the body's measured floor and can overlap the next row.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts, packages/diagram/src/buildBody.ts
- size: function
- cause: measuring different text from the painted row
- confidence: sure

## Port rows ignore their labels' measured line heights
- where: packages/diagram/src/body.ts:168 (measureRow)
- scenario: Use labeled input ports with a 20px diagram font, or one input with a two-line label. Without an explicit ports-row height each label gets a 16-unit slot. The text can outgrow its slot and overlap other labels or body rows even at the recommended body size.
- evidence: read
- severity: medium
- size: function
- cause: fixed fallback height despite measuring label width
- confidence: sure

## DiagramView resizes the outline live while its rows keep their old layout
- where: packages/diagram/src/DiagramView.tsx:173 (Inner)
- scenario: In a view with onResize, drag the bottom-right handle of a body with a centered label. The outline grows and its divider rules are computed from the preview box, while the label stays centered in the old box until the host rebuilds specs after release. The resize action supports preview followers, but the view never installs its body follower.
- evidence: read
- severity: medium
- size: function
- cause: body follower absent from the view's resize dependencies
- confidence: sure

## Resizing a body with a slot or perimeter labels leaves its text at the old positions
- where: packages/diagram/src/bodyFollower.ts:34 (restacked)
- scenario: Resize a built body through bodyFollower with a centered label and an image slot, or a centered label and a named perimeter port. Both builds use the fixed record. The follower can move perimeter labels, but leaves the body rows at their old positions and widths in preview and commit, so they no longer match a build at the resized dimensions.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyFollower.ts, packages/diagram/src/bodyRelayout.ts, packages/diagram/src/fromData.ts
- size: design
- cause: fixed body excludes row layout from the resize path
- confidence: sure

## Port rows and labels drift from a fresh layout when a body is resized
- where: packages/diagram/src/bodyFollower.ts:40 (restacked)
- scenario: Grow a rectangular body with verticalAlign top and one left port row from 80 to 160 units tall. A port centered at local y=16 has a stored normalized anchor of 0.2. The follower moves its label and the port to y=32, while a fresh body at that height still places the row and anchor at y=16. Preview and commit lose the authored top alignment.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyFollower.ts, packages/diagram/src/bodyRelayout.ts, packages/diagram/src/body.ts
- size: design
- cause: shifting normalized anchors without recomputing row positions
- confidence: sure

## A tall labeled bar can still have zero content space after fitting
- where: packages/diagram/src/bodyFit.ts:38 (growToFit)
- scenario: Give a bar outline a label and a 32 by 100 authored box. At that aspect the vertical bar has no label strip. The first growth step adds height only, which keeps the bar vertical and makes no progress, so fitting returns the original box and places the row below it. Growing width to the threshold can provide a strip without shrinking the authored box.
- evidence: read
- severity: medium
- size: design
- cause: local shortfall iteration cannot cross the outline's aspect threshold
- confidence: sure

## A stencil ghost can be smaller than the body placed by a click
- where: packages/diagram/src/StencilGhost.tsx:24 (StencilGhost)
- scenario: Give a custom palette stencil a compact nominal size and a long or multiline title. The ghost uses the nominal width and height directly, while stencilInsertOps grows the same box to its row floor. The outline changes size on drop even at constant zoom. The same mismatch occurs for a compact custom pool with enough lanes to exceed its nominal size.
- evidence: read
- severity: medium
- fix: packages/diagram/src/StencilGhost.tsx, packages/diagram/src/stencil.ts, packages/diagram/src/containers/containerStencils.ts
- size: design
- cause: preview bypasses insertion sizing
- confidence: sure

## Releasing a container teleports members whose positions came from layout
- where: packages/diagram/src/applyEdit.ts:42 (applyDiagramEdit)
- scenario: Build a box at (400, 300) with a member that has no authored at, using layout none. The build seeds that member inside the box. Release members through DiagramView and store the edit with applyDiagramEdit. The report supplies only the region id, so the helper removes membership without persisting the member's world position. The next build seeds it near the origin, whereas the scene-level release preserves its world position.
- evidence: read
- severity: medium
- fix: packages/diagram/src/applyEdit.ts, packages/diagram/src/regionEditing.ts, packages/diagram/src/regionSync.ts
- size: design
- cause: release report omits laid-out member positions
- confidence: sure

## Editing with pin false preserves existing pins
- where: packages/diagram/src/applyEdit.ts:34 (applyDiagramEdit), packages/diagram/src/applyEdit.ts:71 (applyNodeResizes)
- scenario: Load data with a pinned node and container, then use pin false when persisting moves, box edits, or resizes so a later live layout can move them. The helper spreads the original pinned true and skips writing the pin field. The next layout still treats them as fixed, contrary to the option's documented unpinned result.
- evidence: read
- severity: medium
- size: line
- cause: omitting the pin update preserves the old pin
- confidence: sure

## Chain's second placement pass moves nodes pinned through an iterator
- where: packages/diagram/src/chain.ts:128 (chainPlan)
- scenario: Pass a Set of pinned node IDs through its values() iterator as opts.pin, and arrange a side input with nodeGap 8 so chain widens its side gap. The first placeSlots call consumes the iterator. The second pass reads an exhausted iterator and may move the pinned node or change translation for the entire layout.
- evidence: read
- severity: medium
- size: line
- cause: multiple passes enumerate a caller-supplied one-shot iterable
- confidence: sure

## Chain adds side-track clearance even when there are no side tracks
- where: packages/diagram/src/chain.ts:127 (chainPlan)
- scenario: Set nodeGap to 8 and lay out an explicit chain with a disconnected node hung beside its last node. There are no connecting edges or turns, but tracksNeeded returns zero and chain still widens the gap to 12. The requested gap is enough for the layout it actually draws.
- evidence: read
- severity: low
- size: line
- cause: track edge clearance added to an empty track set
- confidence: sure

## A synchronous unmount during an individual edit callback can deliver onEdit after teardown
- where: packages/diagram/src/batchedEdits.ts:48 (useBatchedEdits)
- scenario: Supply both onMove and onEdit, and synchronously close the editor from onMove with flushSync. The cleanup clears pending before the wrapper calls gather. The wrapper then queues a new batch against the unmounted view and calls the former onEdit in a microtask, even though teardown is supposed to discard that batch. The same ordering exists for onEditContainer.
- evidence: read
- severity: low
- size: function
- cause: batch can be enqueued after its cleanup
- confidence: sure

## Bodies built with a rotated pose give their rows unrotated centers
- where: packages/diagram/src/buildBody.ts:89 (buildBody)
- scenario: Build an 80 by 40 rectangular body at a quarter-turn with a header and a lower label, then localize the specs as documented. Each child inherits the parent's rotation, but its world center stays at the unrotated row coordinates. Localization faithfully keeps those centers, so the header remains above the body center in world coordinates instead of following the rotated header band to the side.
- evidence: read
- severity: medium
- size: function
- cause: copying parent pose fields without transforming row centers
- confidence: sure

## Files read

packages/diagram/src/DiagramView.tsx
packages/diagram/src/StencilGhost.tsx
packages/diagram/src/actionParamSchema.ts
packages/diagram/src/applyEdit.ts
packages/diagram/src/batchedEdits.ts
packages/diagram/src/body.ts
packages/diagram/src/bodyFit.ts
packages/diagram/src/bodyFollower.ts
packages/diagram/src/bodyNode.ts
packages/diagram/src/bodyRelayout.ts
packages/diagram/src/bodyRules.ts
packages/diagram/src/buildBody.ts
packages/diagram/src/chain.ts

<!-- done: 16 findings, files read: 13 -->
