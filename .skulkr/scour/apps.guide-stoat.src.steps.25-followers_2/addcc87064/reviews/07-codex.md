## Fit page and Next page can navigate to hidden pages
- where: apps/guide-stoat/src/steps/25-followers/commands.ts:40 (commandsOf)
- scenario: Hide the second page using the page list, leave the first page in view, then press Next page. The action advances through all placed pages, so it fits the hidden second page and shows a blank workspace. Fit page also treats the hidden page's rectangle as visible and keeps fitting it. Both commands should use the pages the canvas shows.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.tsx
- size: line
- cause: navigation receives unfiltered placed pages
- confidence: sure

## Inspector position edits are undone by the lane layout
- where: apps/guide-stoat/src/steps/25-followers/properties.ts:17 (BOX_PROPERTIES)
- scenario: Add a box to the lane and enter a new X or Y in the box inspector. The inspector offers both fields as writable, but the pose edit asks the lane to lay out its children again and the box returns to its slot. The inspector should present the layout-owned coordinates as read-only or omit them for a slotted child.
- evidence: read
- severity: medium
- size: function
- cause: position fields ignore layout ownership
- confidence: sure

## A full lane rejects a box-for-box swap
- where: apps/guide-stoat/src/steps/25-followers/lane.ts:31 (LaneDrops)
- scenario: Fill the lane with four Add box presses and select one of its boxes and Start, which has the same size. Swap checks whether Start can enter the lane and the lane counts all four occupants plus Start. It refuses even though the selected lane box would leave during the swap and the lane would still have four children.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/admitsChild.ts, packages/core/src/interactions/actions/canSwap.ts
- size: design
- cause: admission receives incoming ids without outgoing ids
- confidence: sure

## Opening an earlier Stoat document loses its connectors
- where: apps/guide-stoat/src/steps/25-followers/file.ts:37 (openFromFile)
- scenario: Connect two boxes in chapter 23, Save, then open that stoat.json in chapter 25. The envelope decodes and Open reports success, but the old link has data.from, data.to and data.rising with neither a stroke nor derivation functions. Chapter 25 removed its painter, so its wire disappears and moving either endpoint cannot update it. The loader should migrate the older connector representation or reject the incompatible document before replacing the scene.
- evidence: read
- severity: medium
- size: function
- cause: shared document version with an unmigrated connector schema
- confidence: sure

## Resizing a box leaves its label at the old center
- where: apps/guide-stoat/src/steps/25-followers/document.ts:42 (label)
- scenario: Resize Start from its bottom-right handle to double its width. Its label is an independent fixed-size child, so the resize writes the box while holding the label at its original world pose. The text stays near the left quarter of the wider box instead of centering in it. Lane boxes and boxes drawn with the box tool use the same fixed child strategy.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts, apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx, apps/guide-stoat/src/steps/25-followers/drawBox.ts
- size: design
- cause: label geometry is independent of the box it labels
- confidence: sure

## Connector endpoints miss the outline of a skewed box
- where: apps/guide-stoat/src/steps/25-followers/link.ts:31 (edgeToward)
- scenario: Connect Start to Work, turn Work's group, then select Start and Work together and stretch the shared selection horizontally. The resize action writes a residual skew into Work's RectPose.transform. The box painter applies the full frame, but edgeToward undoes and reapplies only rotation, so the arrow can stop short of the visible edge or run into the box.
- evidence: read
- severity: medium
- size: function
- cause: endpoint intersection ignores the residual affine transform
- confidence: sure

## A connection drag can outlive the document it started in
- where: apps/guide-stoat/src/steps/25-followers/connect.ts:85 (connectAction)
- scenario: Open a saved document without Start from a slow file and begin dragging Start's connection handle while it is still reading. After Open replaces the scene in place, release over an existing box. The drag resolves its destination in the new document but writes the old source id into dependsOn. The resulting invisible link is recorded in the new document's history. Release should discard the connection if its source was removed or replaced.
- evidence: read
- severity: medium
- size: function
- cause: commit uses a captured id without validating the source incarnation
- confidence: likely

## Files read

apps/guide-stoat/src/steps/25-followers/commands.ts
apps/guide-stoat/src/steps/25-followers/connect.ts
apps/guide-stoat/src/steps/25-followers/document.ts
apps/guide-stoat/src/steps/25-followers/drawBox.ts
apps/guide-stoat/src/steps/25-followers/edits.ts
apps/guide-stoat/src/steps/25-followers/file.ts
apps/guide-stoat/src/steps/25-followers/lane.ts
apps/guide-stoat/src/steps/25-followers/link.ts
apps/guide-stoat/src/steps/25-followers/model.ts
apps/guide-stoat/src/steps/25-followers/pages.ts
apps/guide-stoat/src/steps/25-followers/paint.ts
apps/guide-stoat/src/steps/25-followers/preset.ts
apps/guide-stoat/src/steps/25-followers/properties.ts

<!-- done: 7 findings, files read: 13 -->
