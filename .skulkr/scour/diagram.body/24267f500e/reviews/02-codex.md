## Applying an edit with pin disabled leaves previously pinned items pinned
- where: packages/diagram/src/applyEdit.ts:36 (applyDiagramEdit), packages/diagram/src/applyEdit.ts:62 (applyNodeResizes)
- scenario: Apply a move or resize with `{ pin: false }` to a node previously pinned by the default helper, or move an already pinned container box. The spread preserves `pinned: true`, so the later layout keeps the item fixed despite the documented opt-out leaving edited items unpinned.
- evidence: read
- severity: medium
- fix: packages/diagram/src/applyEdit.ts
- size: function
- cause: the false branch preserves the previous pin
- confidence: sure

## Bodies with a slot or port row silently lose their dividers
- where: packages/diagram/src/bodyRules.ts:9 (bodyRules)
- scenario: Build a diagram node with a label, divider, and image slot. The builder records the divider in `fixed.rows`, but the painter only reads `body.dividers`. The divider takes space during layout and produces no rule.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRelayout.ts, packages/diagram/src/bodyRules.ts
- size: design
- cause: the painter ignores divider records on fixed bodies
- confidence: sure

## A released lane's members are persisted behind its pool
- where: packages/diagram/src/applyEdit.ts:105 (release)
- scenario: Release a lane from a pool inside a container. The live release inserts the lane's members immediately after the pool so the pool cannot paint over them. The data helper puts them immediately before the pool in the parent's member list, reversing the order when the view rebuilds.
- evidence: read
- severity: medium
- fix: packages/diagram/src/applyEdit.ts
- size: line
- cause: the lane lift inserts on the wrong side of the pool
- confidence: sure

## Fields with a multiline label and value receive too little height
- where: packages/diagram/src/body.ts:161 (measureRow)
- scenario: Give a diagram node a field labeled `Job\nStatus` with a value of `Ready\nWaiting`. The builder emits `Job\nStatus: Ready\nWaiting`, which has three lines, but the row takes the maximum of the two separately measured heights and reserves two lines. The last line is outside its allotted box and can crowd the following row.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts, packages/diagram/src/buildBody.ts
- size: function
- cause: field sizing measures separate strings and painting uses their concatenation
- confidence: sure

## A multiline header aside is fitted only to the title's height
- where: packages/diagram/src/body.ts:140 (headerBand)
- scenario: Build a header with title `Build` and aside `Queued\nRetrying`. The aside contributes its width, but its text box and band use the one-line title height, so the second line has no room inside its assigned box.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts, packages/diagram/src/bodyRelayout.ts
- size: function
- cause: aside height is discarded during measurement
- confidence: sure

## Relayout forgets an empty header that has a visible aside
- where: packages/diagram/src/bodyRelayout.ts:151 (relayoutBodies)
- scenario: Build a node through `diagramScene` with an empty header title, a visible aside, and a label below. The builder emits the aside and skips the empty title node. On relayout the missing title makes row zero a content slot, so the label is restacked as though there were no header while the painter still uses the old header and the aside stays in its old position.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRelayout.ts
- size: function
- cause: missing-node fallback runs before recorded header detection
- confidence: sure

## A palette ghost understates the size of a stencil that grows on insertion
- where: packages/diagram/src/StencilGhost.tsx:24 (StencilGhost)
- scenario: Drag a custom stencil whose long title forces its body wider than the nominal size, or a pool stencil with enough initial lanes that their minimum depths exceed its nominal size. The ghost uses the nominal dimensions at every zoom, whereas click insertion grows the body or pool before storing it.
- evidence: read
- severity: low
- fix: packages/diagram/src/StencilGhost.tsx, packages/diagram/src/stencil.ts, packages/diagram/src/containers/containerStencils.ts
- size: design
- cause: the ghost bypasses the inserted footprint calculation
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
