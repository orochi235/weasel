## Resizing a starter box leaves its label in the old text frame
- where: apps/guide-stoat/src/steps/27-clipboard/document.ts:42 (label)
- scenario: Resize Start wider with its right handle, or narrower with its left handle. The box gets a new pose but the label is a regular child with a fixed 120×80 text frame. The resize action writes the selected box and preserves the position of unwritten contents. The text stays centered in the old frame and can extend outside a shrunken box. The label should follow the box's new bounds and wrap within them.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx, apps/guide-stoat/src/steps/27-clipboard/edits.ts, apps/guide-stoat/src/steps/27-clipboard/file.ts
- size: design
- cause: label frames store the initial box dimensions
- confidence: sure

## A connection can snap to a box that the drop cannot pick
- where: apps/guide-stoat/src/steps/27-clipboard/connect.ts:71 (connectAction)
- scenario: Enter the starter group, select Work, and drag its connection handle near Start's center with snapping enabled. BOX_CENTERS offers Start and the preview snaps to its center. On release, nodeAtPoint applies the entered-group scope, so it cannot pick Start and creates no link. The preview should only snap to centers that can accept the connection.
- evidence: read
- severity: medium
- size: function
- cause: snap candidates ignore the picker's entered-group scope
- confidence: sure

## Connector endpoints miss the painted outline after a nonuniform resize
- where: apps/guide-stoat/src/steps/27-clipboard/link.ts:31 (edgeToward)
- scenario: Link Work and Done, turn the starter group, then enter the group and select both boxes. Stretch the selection horizontally. The kit's resize writes an affine transform for the obliquely rotated boxes, and the shape renderer applies it. The connector intersects the outline using only rotation, so its line can end inside the painted box or leave a visible gap where it should touch the edge.
- evidence: read
- severity: medium
- size: function
- cause: outline intersection omits the affine transform
- confidence: sure

## The connection gesture can commit a link after its source is undone
- where: apps/guide-stoat/src/steps/27-clipboard/connect.ts:88 (connectAction)
- scenario: Draw a box, begin dragging from its connection handle, and keep the pointer down while using a second pointer or keyboard focus to activate the History panel's preceding entry. The jump removes the new box. Releasing over Start still adds a link with the captured source ID. The scene permits missing dependencies and the derivation draws nothing, leaving an invisible link and an undo entry. The action should decline once the source is gone.
- evidence: read
- severity: medium
- size: line
- cause: source validity is checked only at drag start
- confidence: likely

## Add box can consume a lane slot while the lane is hidden
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:39 (canAddBox)
- scenario: Hide the lane with its Paint order visibility toggle, then press Add box. Render order still includes the lane, and the enabled check only looks at its lock and child count. A box and its label are added under the hidden lane and consume a slot with no visible result. Ordinary insertion rejects hidden parents through the kit's child admission rule.
- evidence: read
- severity: medium
- size: line
- cause: lane admission ignores effective visibility
- confidence: sure

## The stencil carry shows a placement preview on a locked layer
- where: apps/guide-stoat/src/steps/27-clipboard/stencilDrop.ts:34 (dropStencilAction)
- scenario: Lock the boxes layer in Paint order and drag Note onto page 1. The action offers the same box preview it gives for a valid drop. Releasing calls BoxInsert, which refuses the locked layer, so the promised placement vanishes without creating anything. The preview should reflect the insertion's refusal.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
- size: design
- cause: preview does not consult insertion eligibility
- confidence: sure

## A rounded box can be picked in its empty corners
- where: apps/guide-stoat/src/steps/27-clipboard/drawBox.ts:21 (BOX_PAINTER)
- scenario: Zoom in to 400% and click just inside Start's pose rectangle near its upper-left corner, far enough from its rounded stroke to exceed the pick tolerance. The box has no silhouette callback, so shape picking uses the full pose rectangle and hits it in the blank corner. A connection drop there likewise treats it as the painted target. The pick outline should follow the same rounded path the painter uses.
- evidence: read
- severity: low
- size: function
- cause: custom painter supplies no picking silhouette
- confidence: sure

## Start's color slider resets the fill's opacity
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:105 (boxWithColor)
- scenario: Set Start's solid fill to 50% opacity in the Style panel, then move Start's color slider to another swatch. The slider writes a fresh solid paint with default opacity, so a hue edit also makes the box opaque. The kit's color-only edit preserves the existing opacity when the new color has no alpha channel.
- evidence: read
- severity: low
- size: line
- cause: color replacement discards paint opacity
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

<!-- done: 8 findings, files read: 14 -->
