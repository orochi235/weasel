## The Start color slider reports blue for fills outside its palette
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:138 (StoatEditor)
- scenario: On the initial scene, click Recolor. Start takes the Done gradient, so colorIndexOf returns -1. The slider displays the blue stop and exposes its hex value even though Start has a gradient. Undo and redo can restore the same mismatch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/edits.ts
- size: function
- cause: unknown fill mapped to first palette stop
- confidence: sure

## Edit controls still submit mutations after the Boxes layer is locked
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:123 (StoatEditor)
- where: apps/guide-stoat/src/steps/08-selection/Stoat.tsx:133 (StoatEditor)
- scenario: Lock the Boxes layer in Paint order, then click Move group or Add box, or change Start's color. The controls remain enabled and call scene mutators that throw on the locked group, target layer, or Start node. The controls should account for the lock before submitting an edit. Turn group, Delete box when an added box exists, and Recolor have the same missing preflight.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/edits.ts, apps/guide-stoat/src/steps/08-selection/edits.ts
- size: function
- cause: toolbar eligibility ignores scene locks
- confidence: sure

## The selection chapter also reports blue for a gradient fill
- where: apps/guide-stoat/src/steps/08-selection/Stoat.tsx:151 (StoatEditor)
- scenario: Click Recolor in the opening scene. Start receives Done's gradient while the slider reports palette stop zero as Start's current color.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/edits.ts
- size: function
- cause: unknown fill mapped to first palette stop
- confidence: sure

## Ungroup is enabled when a locked member prevents the operation
- where: apps/guide-stoat/src/steps/08-selection/Stoat.tsx:141 (StoatEditor)
- scenario: Lock Work in Paint order, select Group in Boxes, then click Ungroup. The group itself is selectable, so the button is enabled. The helper tries to move Work out of the group, which the scene rejects by throwing and rolling back the batch. Ungroup eligibility should account for the children the operation must move.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/groups.ts
- size: function
- cause: ungroup eligibility checks only selected node kind
- confidence: sure

## Files read

apps/guide-stoat/src/steps/06-ops/edits.ts
apps/guide-stoat/src/steps/07-history/HistoryPanel.tsx
apps/guide-stoat/src/steps/07-history/PageCaption.tsx
apps/guide-stoat/src/steps/07-history/Stoat.css
apps/guide-stoat/src/steps/07-history/Stoat.tsx
apps/guide-stoat/src/steps/07-history/TreePanel.tsx
apps/guide-stoat/src/steps/07-history/drawBox.ts
apps/guide-stoat/src/steps/07-history/edits.ts
apps/guide-stoat/src/steps/08-selection/HistoryPanel.tsx
apps/guide-stoat/src/steps/08-selection/PageCaption.tsx
apps/guide-stoat/src/steps/08-selection/SelectionList.tsx
apps/guide-stoat/src/steps/08-selection/Stoat.css
apps/guide-stoat/src/steps/08-selection/Stoat.tsx
apps/guide-stoat/src/steps/08-selection/TreePanel.tsx

<!-- done: 4 findings, files read: 14 -->
