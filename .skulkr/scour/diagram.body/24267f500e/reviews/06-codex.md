## The no-pin option preserves existing pins
- where: packages/diagram/src/applyEdit.ts:27 (applyDiagramEdit), packages/diagram/src/applyEdit.ts:62 (applyNodeResizes)
- scenario: Save a drag with default options to pin a node, then save another move or resize with pin false in a layout-none editor → the returned node still has pinned: true and an explicit later layout leaves it behind. The same happens to previously pinned region boxes. The option documents leaving edited nodes and boxes unpinned so later layouts can move them.
- evidence: read
- severity: medium
- size: function
- cause: spreading old pin before a conditional write that only sets true
- confidence: sure

## A synchronous legacy callback can redirect a queued edit to the wrong handler
- where: packages/diagram/src/batchedEdits.ts:47 (useBatchedEdits)
- scenario: An editor gives each open document its own onEdit closure and synchronously switches documents in its legacy onMove callback using flushSync. The wrapper invokes onMove before gathering the first report, so gather captures the newly committed document's onEdit and delivers the old document's move to it. The same order exists for onEditContainer.
- evidence: read
- severity: medium
- size: line
- cause: reading the batch recipient after calling host code
- confidence: sure

## Fields measure their pieces but render a different text block
- where: packages/diagram/src/body.ts:161 (measureRow)
- scenario: A field has label "Status" and a value such as "Running\nWaiting". The builder paints "Status: Running\nWaiting", while the floor measures "Status" and the widest value line independently with an arbitrary 8px separator. Even a single-line field at a large font size can have a rendered colon and space wider than that allowance. A multiline label and multiline value also need the sum of their line counts minus one, while the row is given the greater of the two heights.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts, packages/diagram/src/buildBody.ts
- size: function
- cause: measuring separate runs for a single formatted text node
- confidence: sure

## A multiline header aside gets a single-line band
- where: packages/diagram/src/body.ts:140 (headerBand)
- scenario: A one-line title with aside "Draft\nInternal" measures both aside lines but uses only their width. The aside is assigned the title's line-box height and the header band remains one line tall, leaving the extra aside line outside its allotted space.
- evidence: read
- severity: medium
- size: function
- cause: discarding aside height
- confidence: sure

## An aside-only header disappears from row layout after remeasurement
- where: packages/diagram/src/bodyRelayout.ts:151 (relayoutBodies)
- scenario: Build a diagramScene node with a header whose text is empty and whose aside is "Draft", plus a label below. fromData emits the aside node but skips the empty title node. Change the label or remeasure the fonts. The missing row-zero node makes the header a slot, so relayout no longer positions the aside and stacks the remaining rows using ordinary content padding and gaps in place of the separate header band.
- evidence: read
- severity: medium
- size: function
- cause: treating a missing title node as proof that its row is a slot
- confidence: sure

## Bodies with slots, port rows or outside port labels lose divider rules
- where: packages/diagram/src/bodyRules.ts:8 (bodyRules)
- scenario: Give a diagramScene body an image slot, a divider and a label. bodyLayoutOf stores the divider in fixed.rows and the builder emits no node for that row. bodyRules reads only body.dividers, so the divider reserves space but never paints. A labeled perimeter port triggers the same failure.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRules.ts, packages/diagram/src/bodyRelayout.ts, packages/diagram/src/types.ts
- size: design
- cause: divider renderer only reads the editable body record
- confidence: sure

## Resizing a fixed body shifts row port labels away from the layout used to build it
- where: packages/diagram/src/bodyFollower.ts:34 (restacked)
- scenario: Use bodyFollower on a rectangular diagramScene body with a top-aligned labeled ports row, then double its height. A rebuild places the row and its port at the same distance from the top. The follower gets no recordedLayout for fixed bodies and resolves the old normalized port coordinate against the doubled height, so the label and port move down while the surrounding rows stay where they were.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyFollower.ts, packages/diagram/src/bodyRelayout.ts, packages/diagram/src/types.ts
- size: design
- cause: fixed bodies lack a recorded layout usable by the follower
- confidence: sure

## A chain adds routing clearance even when there are no side tracks
- where: packages/diagram/src/chain.ts:127 (chainPlan)
- scenario: Lay out a chain with an unconnected hanger and nodeGap: 4. tracksNeeded returns zero, but the second placement uses a 12-unit gap between the line and its first hanger band. There are no edges requiring that clearance, so the requested 4-unit spacing should apply.
- evidence: read
- severity: low
- size: line
- cause: unconditional extra track interval when the track count is zero
- confidence: sure

## Palette ghosts use the nominal size even when insertion grows the stencil
- where: packages/diagram/src/StencilGhost.tsx:21 (StencilGhost)
- scenario: Drag a pool stencil with enough initial lanes that their minimum stack size exceeds stencil.size. The SVG uses stencil.size while container insertion expands the frame via poolHolding. A shape stencil with rows that exceed its nominal size has the same mismatch because buildBody grows it to fit. The displayed size should match the click-sized inserted frame, as the ghost API describes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/StencilGhost.tsx, packages/diagram/src/stencil.ts, packages/diagram/src/containers/containerStencils.ts
- size: design
- cause: preview sizes independently of insertion
- confidence: sure

## A generated header aside ID can collide with a distinct authored row ID
- where: packages/diagram/src/buildBody.ts:104 (buildBody)
- scenario: Build node "card" with a header ID "title", an aside whose callback returns data, and a separate label with ID "title:aside". Although the authored rows have distinct IDs, both leaves get "card/title:aside". They cannot be inserted as distinct scene nodes.
- evidence: read
- severity: low
- size: function
- cause: generated aside suffix shares the authored ID namespace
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

<!-- done: 10 findings, files read: 13 -->
