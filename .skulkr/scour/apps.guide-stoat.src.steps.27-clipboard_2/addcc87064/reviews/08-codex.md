## Alternating the Paste button and Cmd+V stacks copies on each other
- where: apps/guide-stoat/src/steps/27-clipboard/clipboard.ts:41 (useStoatClipboard)
- scenario: Copy Start with working OS clipboard permissions, click the toolbar Paste button, then use Cmd+V on the same canvas without moving either copy. The two pastes both use the first cascade offset, so the second box covers the first. Repeated pastes of the same copy should advance one cascade regardless of which Paste control is used.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx, packages/editing/src/clipboard/clipboardOps.ts, packages/editing/src/ingest/weaselJsonHandler.ts
- size: design
- cause: the shared clipboard hook and canvas ingestion maintain independent paste runs
- confidence: sure

## A box still intercepts clicks throughout its empty interior when its fill is removed
- where: apps/guide-stoat/src/steps/27-clipboard/drawBox.ts:21 (BOX_PAINTER)
- scenario: Place two boxes partly on top of each other and set the front box's Fill to None in the Style panel. Click in the overlap, well away from the front box's outline and label. The front box receives the click because the custom painter supplies neither a silhouette nor ink and the shape picker accepts its entire pose rectangle. The click should reach the back box through the unpainted interior.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: box painter supplies drawing commands without shape picking geometry or ink
- confidence: sure

## A stencil carry previews placement on a layer that refuses the drop
- where: apps/guide-stoat/src/steps/27-clipboard/stencilDrop.ts:33 (dropStencilAction)
- scenario: Open a Stoat document with the boxes layer locked and carry Note over either page. The normal landing outline follows the pointer, then release silently produces no box because BoxInsert rejects the locked destination. The carry should indicate that the current destination refuses placement.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
- size: function
- cause: the carry preview never asks whether the destination admits an insert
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
<!-- done: 3 findings, files read: 14 -->
