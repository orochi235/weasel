## Open accepts box data that crashes the editor
- where: apps/guide-stoat/src/steps/27-clipboard/file.ts:38 (openFromFile)
- scenario: Save Stoat's document, then open a JSON copy with the fill record missing from the Start box's data. The generic decoder checks the scene envelope and node structure, then the type arguments let the unchecked app data through. Open replaces the current document and the Start color control reads `data.fill.paint`, throwing during render. Reject the invalid document before replacing the current scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked app data at the file boundary
- confidence: sure

## Resizing a starter box leaves its label at the old size
- where: apps/guide-stoat/src/steps/27-clipboard/document.ts:43 (label)
- scenario: Resize Start from 120 × 80 to about 60 × 40 with the selection handles. The resize writes the selected box's pose and the label retains its 120 × 80 layout box, so its text is centered near the bottom-right edge instead of the center of the resized box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/edits.ts, apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
- size: design
- cause: static child geometry for a label that should fill its parent
- confidence: sure

## Add box reports success while inserting into a hidden lane
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:41 (canAddBox)
- scenario: Hide the lane in Paint order while it has a free slot, then press B. The render-order list still contains the lane, the command stays enabled, and an invisible child is inserted and recorded in undo. The action should refuse while its destination is hidden.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing visibility check on the destination
- confidence: sure

## Connect can commit after its source box disappears
- where: apps/guide-stoat/src/steps/27-clipboard/connect.ts:88 (connectAction)
- scenario: Start dragging from a newly inserted box, then use the history panel to step back before its insertion while holding the drag. Release over a surviving box. The action still uses the saved source id and creates a link whose source is missing, so Connect adds an undo entry for a link that cannot draw. The release should decline once its source is gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source validated only at drag start
- confidence: likely

## Stencil shows a landing outline while the boxes layer refuses the drop
- where: apps/guide-stoat/src/steps/27-clipboard/stencilDrop.ts:34 (dropStencilAction)
- scenario: Lock the boxes layer in Paint order and carry Note over the canvas. The action draws the same landing outline as an allowed drop, but releasing makes nothing because the box insert dep refuses the locked layer. The preview should indicate that the drop is unavailable.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
- size: function
- cause: preview ignores insertion eligibility
- confidence: sure

## Files read

apps/guide-stoat/src/steps/27-clipboard/clipboard.ts
apps/guide-stoat/src/steps/27-clipboard/commands.ts
apps/guide-stoat/src/steps/27-clipboard/connect.ts
apps/guide-stoat/src/steps/27-clipboard/document.ts
apps/guide-stoat/src/steps/27-clipboard/drawBox.ts
apps/guide-stoat/src/steps/27-clipboard/edits.ts
apps/guide-stoat/src/steps/27-clipboard/file.ts
apps/guide-stoat/src/steps/27-clipboard/link.ts
apps/guide-stoat/src/steps/27-clipboard/model.ts
apps/guide-stoat/src/steps/27-clipboard/paint.ts
apps/guide-stoat/src/steps/27-clipboard/preset.ts
apps/guide-stoat/src/steps/27-clipboard/stencilDrop.ts
apps/guide-stoat/src/steps/27-clipboard/stencilHandler.ts
apps/guide-stoat/src/steps/27-clipboard/stencils.ts

<!-- done: 5 findings, files read: 14 -->
