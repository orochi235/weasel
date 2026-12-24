## Resizing in the overview bypasses the minimum box size
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:301 (StoatEditor)
- scenario: Select a box and drag its resize handle in the interactive overview. That canvas uses the default resize behaviors, so it can shrink the same box below the 60 × 40 minimum enforced by the main canvas.
- evidence: read
- severity: medium
- size: line
- cause: resize options supplied to only one canvas
- confidence: sure

## Successful pastes leave the previous omission message visible
- where: apps/guide-stoat/src/steps/32-editor/clipboard.ts:40 (useStoatClipboard)
- scenario: Paste a selection containing a link without its endpoints, then copy and paste a standalone box. The second paste succeeds but the status still says Paste left out one item because the clipboard hook only calls the omission callback when it has omissions.
- evidence: read
- severity: low
- size: function
- cause: paste status only updated on omissions
- confidence: sure

## Hidden boxes still attract connector snaps
- where: apps/guide-stoat/src/steps/32-editor/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide a box in the tree, then drag a connector near its former center. The render-order list still contains the hidden box and the drawn-box lookup still returns its bounds, so the connector jumps toward an invisible target that the drop picker cannot hit.
- evidence: read
- severity: medium
- size: line
- cause: snap candidates omit the scene visibility check
- confidence: sure

## Add box stays enabled when the lane is locked
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:174 (StoatEditor)
- scenario: Lock the lane in the tree with a slot still free and press B. The command checks only that a lane and a free slot exist, then tries to insert under the locked lane, which the scene rejects with an exception.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/edits.ts
- size: line
- cause: availability check ignores effective lock
- confidence: sure

## Recolor tries to write locked boxes
- where: apps/guide-stoat/src/steps/32-editor/commands.ts:59 (useCommands)
- scenario: Lock Start in the tree and run Recolor. The command is still offered, and recolor includes Start in the paint batch. The default commit adapter writes through the guarded scene update, which rejects the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/edits.ts
- size: function
- cause: recolor targets ignore effective locks
- confidence: sure

## Connector drops stop at a non-box above the target
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:64 (connectAction.start)
- scenario: Drop a picture over part of a destination box and drag a connector to the box's center beneath the picture. Center snapping still offers the box, but the single-best pick returns the picture and the drop is discarded. The promised topmost box lookup needs to skip non-box hits.
- evidence: read
- severity: medium
- size: function
- cause: box filtering happens after picking a single hit
- confidence: sure

## Renaming a page resets the overview's pan and zoom
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:217 (StoatEditor)
- scenario: Zoom in on a box in the overview and rename a page. The placed-page array gets a new identity because it tracks names, so the overview refits all pages even though their bounds did not change.
- evidence: read
- severity: low
- size: line
- cause: refit depends on bounds object identity
- confidence: sure

## Modified clicks on a connection handle are claimed without a binding
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:120 (connectContribution)
- scenario: Hold Shift or Ctrl before pressing a connection handle, then release without moving far enough to start a drag. The handle claims that pointer press, but its grab action only matches an unmodified click, so the click reaches the development warning the grab action was added to prevent.
- evidence: read
- severity: low
- size: line
- cause: modifier coverage differs between drag and click
- confidence: likely

## Files read

apps/guide-stoat/src/steps/32-editor/Stoat.tsx
apps/guide-stoat/src/steps/32-editor/StylePanel.tsx
apps/guide-stoat/src/steps/32-editor/TreePanel.tsx
apps/guide-stoat/src/steps/32-editor/arrange.ts
apps/guide-stoat/src/steps/32-editor/centers.ts
apps/guide-stoat/src/steps/32-editor/clipboard.ts
apps/guide-stoat/src/steps/32-editor/commands.ts
apps/guide-stoat/src/steps/32-editor/connect.ts
apps/guide-stoat/src/steps/32-editor/cursors.ts
apps/guide-stoat/src/steps/32-editor/document.ts
apps/guide-stoat/src/steps/32-editor/drawBox.ts

<!-- done: 8 findings, files read: 11 -->
