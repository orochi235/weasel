## Next page can navigate to a hidden page
- where: apps/guide-stoat/src/steps/27-clipboard/commands.ts:87 (commandsOf)
- scenario: Hide page 2 in the paint-order panel, then use Next page from page 1. The command advances through all placed pages and fits page 2, even though the canvas filters it out of the paper and captions and hides its contents. Fit page can then fit the same blank region again. The view commands should choose among the displayed pages.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
- size: line
- cause: navigation receives the unfiltered page list
- confidence: sure

## Connecting overlapping boxes records an invisible link
- where: apps/guide-stoat/src/steps/27-clipboard/connect.ts:88 (connectAction)
- scenario: Move two boxes so their horizontal extents overlap, then drag a connection from one box's handle to the other's center. The action finds the target and records Connect in history, but linkPath and linkPose both return null because the outlines leave no gap along the center line. A drop that cannot draw a link should leave the scene and history alone.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/link.ts
- size: function
- cause: connection commit never checks whether the derived line exists
- confidence: sure

## Opening a document carries the previous document's entered group into it
- where: apps/guide-stoat/src/steps/27-clipboard/file.ts:39 (openFromFile)
- scenario: Save the initial document, enter the Work and Done group by double-clicking, and open that save. Both canvases reuse the entered-group store for the same scene object. It resolves its retained group ID against the newly loaded nodes, where that ID exists again. Picking and insertion therefore start scoped inside the new group. A newly opened document should open at its outer scope.
- evidence: read
- severity: medium
- size: function
- cause: document load retains session scope stored outside the snapshot
- confidence: sure

## A connection can snap to a box the release cannot pick
- where: apps/guide-stoat/src/steps/27-clipboard/connect.ts:73 (connectAction)
- scenario: Enter a group, leave a box just outside it by a box inside it, then drag a connector toward the outer box within center-snap range. BOX_CENTERS iterates scene-wide boxes and tests visibility and locks. It offers the outer box's center, while nodeAtPoint filters through the entered-group scope and cannot return that target. The preview advertises the snap but the release can produce no link. Center snaps should obey the same target eligibility as the drop.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/centers.ts
- size: function
- cause: center snap and release use different reachability filters
- confidence: sure

## StoatData excludes standalone text that the enabled preset inserts
- where: apps/guide-stoat/src/steps/27-clipboard/model.ts:51 (StoatData)
- scenario: Paste plain text such as "hello" into the canvas. The text preset's content handler commits a text node with text and fill and without the label role. The resulting data is outside StoatData, so typed consumers of scene.get and persistence are given an incomplete model of the app's own scene.
- evidence: read
- severity: low
- size: design
- cause: the union represents box labels but omits roleless text
- confidence: sure

## A stencil advertises a drop preview on the locked boxes layer
- where: apps/guide-stoat/src/steps/27-clipboard/stencilDrop.ts:33 (dropStencilAction)
- scenario: Lock the boxes layer in Paint order and drag a stencil into the workspace. The carry action starts and shows the same landing outline as on an editable layer. At release BoxInsert rejects the layer and creates nothing. The carry should suppress the landing preview or communicate refusal when the insert site cannot accept the stencil.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
- size: function
- cause: carry preview bypasses the insertion eligibility check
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
<!-- done: 6 findings, files read: 14 -->
