## Field sizing measures different text from what the body draws
- where: packages/diagram/src/body.ts:163 (measureRow)
- scenario: With a measured field whose label is "Status" and whose value contains several lines, the width calculation adds the widest value line to the label width even when that line appears below the prefix. The emitted text is "Status: value", so a long continuation line can add an entire label's worth of unnecessary body width. A wide custom font can also make the measured eight-unit gap smaller than the actual colon and space, clipping a single-line field in a body built at its floor.
- evidence: read
- severity: medium
- size: function
- cause: measuring separate runs with a fixed gap instead of the rendered string
- confidence: sure

## Editing a body with an empty header consumes the band as a regular row
- where: packages/diagram/src/bodyRelayout.ts:151 (relayoutBodies)
- scenario: Build a diagram node with an empty header and a nonempty label below it. fromData omits the empty text node. Editing the label reconstructs row zero as a slot, so layout applies body padding and the inter-row gap around the slot while the renderer still draws the recorded header band. The edited label shifts and the body can grow by the extra spacing.
- evidence: read
- severity: medium
- size: function
- cause: missing-text fallback precedes header reconstruction
- confidence: sure

## Dividers disappear from a body with slots, row ports, or outside port labels
- where: packages/diagram/src/bodyRules.ts:9 (bodyRules)
- scenario: Use a divider to separate a title from an image slot or port row in diagramScene. bodyLayoutOf stores the divider in fixed.rows, so the divider takes up space but bodyRules returns no paths because it only reads body.dividers.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRelayout.ts
- size: design
- cause: divider painter only reads the editable body layout
- confidence: sure

## Palette ghosts understate the click-insert size of stencils with large rows
- where: packages/diagram/src/StencilGhost.tsx:24 (StencilGhost)
- scenario: Preview the sized stencil in stencils.fixture.test.ts, whose 10 by 10 rectangle contains "Far too long for its box". The ghost outline is 10 by 10, while a click insert grows the body to fit the label and padding. The mismatch persists at any zoom because scale only multiplies the declared size.
- evidence: read
- severity: medium
- fix: packages/diagram/src/stencil.ts
- size: function
- cause: ghost uses the authored size without applying the insertion floor
- confidence: sure

## Applying edits with pin disabled leaves previously pinned items pinned
- where: packages/diagram/src/applyEdit.ts:36 (applyDiagramEdit), packages/diagram/src/applyEdit.ts:69 (applyNodeResizes)
- scenario: Load a diagram with a pinned node or region, edit its position or size, and use pin: false as documented so a later layout can move it. The spread preserves pinned: true on edited nodes and region boxes, so the later layout still treats them as pinned.
- evidence: read
- severity: medium
- size: line
- cause: false option skips adding a pin but also skips clearing the old pin
- confidence: sure

## A multiline header aside can run out of its band
- where: packages/diagram/src/body.ts:143 (headerBand)
- scenario: Use a one-line title with an aside such as "Version 2\nDraft". Row text supports hard line breaks, but the band only measures the aside's width and gives both texts the title's single-line box. An aside needing two lines can spill into other rows or be clipped.
- evidence: read
- severity: medium
- size: function
- cause: band height and aside placement only account for the title's height
- confidence: sure

## Row port labels on a diamond do not align with the resolved ports
- where: packages/diagram/src/body.ts:370 (bodyTrait)
- scenario: Build a diamond with two labeled left ports in a single port row. The labels are placed at the row slot centers, while portsOf ray-projects the left-edge anchors toward the diamond from its center. Both off-center ports move vertically toward the middle, separating their connection points from their labels.
- evidence: read
- severity: medium
- fix: packages/diagram/src/ports.ts, packages/diagram/src/buildBody.ts
- size: design
- cause: row labels use the unprojected anchor height while connections use a radial outline projection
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

<!-- done: 7 findings, files read: 13 -->
