## Page navigation can fit a hidden page
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:66 (commandsOf)
- scenario: Hide page 2 in the scene list, fit page 1, then choose Next page. Navigation still fits page 2's rectangle even though Stoat omits its paper, caption, and contents. Fit page on that blank area also chooses the hidden page.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: line
- cause: view commands receive all placed pages while paper and captions use the filtered list
- confidence: sure

## The opening fit can use the stage width before the sidebar settles
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:45 (useOpeningFit)
- scenario: Open Stoat in a frame narrow enough to stack the sidebar. The first render uses the unmeasured side-by-side layout and can have a nonzero but much narrower canvas. The opening fit records that width and marks the element fitted. Once the sidebar stacks and the stage widens, the same element keeps the zoom computed for the narrow stage.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx, apps/guide-stoat/src/steps/23-containers/sideFit.ts
- size: function
- cause: one-shot fit has no layout readiness signal
- confidence: likely

## Resizing a box leaves its label at the old center
- where: apps/guide-stoat/src/steps/23-containers/document.ts:39 (label)
- scenario: Widen Start by dragging its right resize handle. The box becomes wider while the text stays centered in the original 120-pixel-wide label pose. Shrinking from the same edge can leave text outside the box. The seeded, added, and drawn boxes all store a separate label rectangle sized only at creation.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/drawBox.ts, apps/guide-stoat/src/steps/23-containers/edits.ts, apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx
- size: design
- cause: the label rectangle is independent of the box dimensions and resize holds frame contents in place
- confidence: sure

## Grouping boxes inside the lane bypasses the four-box limit
- where: apps/guide-stoat/src/steps/23-containers/lane.ts:13 (LANE_LAYOUT)
- scenario: Add four boxes, select two of them inside the lane, and choose Group. Group inserts under their common parent, the lane. The group takes one slot for its two member boxes, and Add box becomes available even though the lane still contains four boxes. Dropping that same group into the lane from outside would be refused.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/edits.ts, packages/editing/src/actions/edit/group.ts
- size: design
- cause: the box-only rule runs on drag admission while the layout limits direct children of any role
- confidence: sure

## Files read
apps/guide-stoat/src/steps/23-containers/commands.ts
apps/guide-stoat/src/steps/23-containers/connect.ts
apps/guide-stoat/src/steps/23-containers/document.ts
apps/guide-stoat/src/steps/23-containers/drawBox.ts
apps/guide-stoat/src/steps/23-containers/edits.ts
apps/guide-stoat/src/steps/23-containers/file.ts
apps/guide-stoat/src/steps/23-containers/lane.ts
apps/guide-stoat/src/steps/23-containers/menus.ts
apps/guide-stoat/src/steps/23-containers/model.ts
apps/guide-stoat/src/steps/23-containers/pages.ts
apps/guide-stoat/src/steps/23-containers/paint.ts
apps/guide-stoat/src/steps/23-containers/paper.ts
apps/guide-stoat/src/steps/23-containers/preset.ts
apps/guide-stoat/src/steps/23-containers/properties.ts
apps/guide-stoat/src/steps/23-containers/rulers.ts
apps/guide-stoat/src/steps/23-containers/sideFit.ts
<!-- done: 4 findings, files read: 16 -->
