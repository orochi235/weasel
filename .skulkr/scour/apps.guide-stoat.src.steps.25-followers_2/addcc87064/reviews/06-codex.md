## Resizing a box leaves its label centered in the old dimensions
- where: apps/guide-stoat/src/steps/25-followers/drawBox.ts:42 (LABEL_PAINTER.paint)
- scenario: Select Start and drag its right resize handle so it grows from 120 to 240 world units wide. The resize writes the box pose, while the label still paints centered in its own 120-unit pose. The text stays 60 units from the left edge when the box's center is now 120 units from that edge.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/document.ts, apps/guide-stoat/src/steps/25-followers/edits.ts, apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx
- size: design
- cause: fixed child dimensions used for label alignment
- confidence: sure

## Opening a Stoat save from before Chapter 25 loses its visible links
- where: apps/guide-stoat/src/steps/25-followers/file.ts:37 (openFromFile)
- scenario: Connect Start to Work in Chapter 23, save stoat.json, and open it in Chapter 25. The old link loads as a mark with data.from, data.to and a stored pose. Chapter 25 removed the painter that understood that mark and its derived painter requires dependsOn and derivePath, so Open reports success while the connector disappears. The saved endpoints are available to upgrade the link or keep rendering it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/link.ts
- size: design
- cause: connector schema changed without a load migration
- confidence: sure

## Next page navigates to hidden paper and Fit page keeps the view there
- where: apps/guide-stoat/src/steps/25-followers/commands.ts:40 (commandsOf)
- scenario: Hide Page 2 in the tree, fit Page 1, and click Next page. The command advances through all placed pages and fits Page 2 even though Stoat omits its paper, caption and contents. Fit page then picks the same hidden page based on its geometric overlap. Both commands should choose among the pages the canvas actually shows.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.tsx
- size: function
- cause: navigation uses the unfiltered page list
- confidence: sure

## A link ends away from a box outline after a nonuniform resize
- where: apps/guide-stoat/src/steps/25-followers/link.ts:31 (edgeToward)
- scenario: Connect Start to Work, turn Work's group, then select the link and resize its width while keeping its height. Resize propagates to both endpoints, and the nonuniform resize of the turned Work box writes a residual affine transform through remapRotatedLeaf. The box painter draws with the full transform but the connector intersects an outline accounting for rotation alone. Its endpoint can cross the painted box or leave a gap instead of touching it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint intersection ignores the residual affine
- confidence: sure

## Grouping lane boxes bypasses the four-box limit
- where: apps/guide-stoat/src/steps/25-followers/lane.ts:12 (LANE_LAYOUT)
- scenario: Add four boxes, select two of them and invoke Group. Group uses their shared lane as the parent of the new group. The lane's layout accepts this non-box child and counts it as one of three occupied slots. Add box now accepts a fifth box in the lane even though none of the first four was removed. The restriction already applied to drops should also apply to arrivals created by editing.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts
- size: design
- cause: layout caps direct children and validates no roles
- confidence: sure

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

<!-- done: 5 findings, files read: 13 -->
