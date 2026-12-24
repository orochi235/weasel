## Passing pin false leaves previously pinned nodes and containers pinned
- where: packages/diagram/src/applyEdit.ts:36 (applyDiagramEdit), packages/diagram/src/applyEdit.ts:69 (applyNodeResizes)
- scenario: Persist a drag or resize with the default options, then persist a later move or resize of the same node with pin false. The previous pinned: true survives the spread, so a later layout still skips that node. The same happens when persisting a previously pinned container's box. The documented pin false behavior should leave those edited items unpinned.
- evidence: read
- severity: medium
- fix: packages/diagram/src/applyEdit.ts
- size: line
- cause: disabling pinning omits an override of the prior pin
- confidence: sure

## Field rows measure less text than they paint
- where: packages/diagram/src/body.ts:163 (measureRow)
- scenario: Build a content-sized body with a field such as Amount: $10 in a 24 px face. Measurement budgets the label, the value, and a fixed 8 px gap, while the emitted text includes a colon and a space. In the fallback estimate those two characters alone cost 28.8 px, so the formatted text cannot fit on the one line its row budgets. A field with a multiline value also needs measurement of the formatted block.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts, packages/diagram/src/buildBody.ts
- size: function
- cause: sizing and rendering use different field strings
- confidence: sure

## Port rows keep a 16 px slot even when their labels need multiple lines
- where: packages/diagram/src/body.ts:174 (measureRow)
- scenario: Build a typed port row with label "Audio\ninput" under the default height. The width takes the wider of the two measured lines, but the row allocates only one 16 px slot for both. The label can overflow into the next label or row even when the body is grown to its computed floor.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts
- size: function
- cause: fixed default slot height ignores measured label height
- confidence: sure

## Header text can sit outside a diamond's painted header
- where: packages/diagram/src/body.ts:266 (stackRows)
- scenario: Give a diamond a header with a title and aside and let it size to the header. The band fill is clipped to the diamond, which is narrow near its top vertex, while the title and aside use the full bounding rectangle with just the body padding. Text near the left and right edges lies outside the filled band. The header should fit inside the outline or unsupported outline and header combinations should be rejected.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts
- size: design
- cause: rectangular header sizing bypasses outline geometry
- confidence: sure

## Fixed bodies silently lose divider rules
- where: packages/diagram/src/bodyRules.ts:9 (bodyRules)
- scenario: Build a body with a label, divider, and ports row, or add a perimeter port label to a body with a divider. bodyLayoutOf saves the divider under fixed.rows and layout still reserves its row, but bodyRules sees no body.dividers and paints nothing. The divider should draw in its reserved space.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRules.ts, packages/diagram/src/bodyRelayout.ts
- size: function
- cause: the rule painter only reads the text-only body record
- confidence: sure

## Editing a body with an empty title detaches its header aside from the row stack
- where: packages/diagram/src/bodyRelayout.ts:151 (relayoutBodies)
- scenario: Build a diagramScene body with an empty header title, a visible aside, and a label below. fromData omits the empty title node but emits the aside. On editing the lower label, relayoutBodies reconstructs the first row as a slot before it checks the header metadata, so the aside is never positioned and the lower row is laid out with different padding and gap rules from the still-painted header. Relayout should preserve the header row and position its aside.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRelayout.ts
- size: function
- cause: missing text fallback runs before header reconstruction
- confidence: sure

## Resizing a body with ports leaves its text and slots at the old layout
- where: packages/diagram/src/bodyFollower.ts:35 (restacked)
- scenario: Use the exported bodyFollower for a diagramScene body with vertically centered label and ports rows, then resize its height. bodyLayoutOf records a fixed body, so the follower finds no row boxes and leaves the label at its old position. The same happens to the header aside when a perimeter label makes the body fixed. Restacking should use the resized box even for content that cannot be reconstructed from text alone.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyFollower.ts, packages/diagram/src/bodyRelayout.ts
- size: design
- cause: resize restacking requires the text-only body record
- confidence: sure

## A multiline header aside only gets the title's line height
- where: packages/diagram/src/body.ts:141 (headerBand)
- scenario: Build a header with title "Mixer" and aside "Live\nStereo". The aside is measured as a two-line block, but headerBand keeps only its width and stackRows gives it the one-line title's height. The header needs to reserve height for both text blocks so the aside can be drawn inside it.
- evidence: read
- severity: low
- fix: packages/diagram/src/body.ts
- size: function
- cause: header height and aside box height are derived solely from the title
- confidence: sure

## A synchronous unmount from an individual edit callback can schedule a batch after cleanup
- where: packages/diagram/src/batchedEdits.ts:48 (useBatchedEdits)
- scenario: Mount a DiagramView with onMove and onEdit. Have onMove synchronously close the view with flushSync, as a host can do when a drag completes a picker interaction. Cleanup clears pending before the wrapper has gathered the move, then the wrapper queues a new batch and invokes the former onEdit after unmount. The documented cancellation should cover this callback order. The onEditContainer wrapper has the same order.
- evidence: read
- severity: low
- fix: packages/diagram/src/batchedEdits.ts
- size: function
- cause: individual callbacks run before a batch exists for cleanup to cancel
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

<!-- done: 9 findings, files read: 13 -->
