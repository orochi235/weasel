## Add box can give two live boxes the same generated label
- where: apps/guide-stoat/src/steps/31-themes/edits.ts:43 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then use Add box again. The surviving Box 2 keeps its label and the new box is also labeled Box 2 because the live count has fallen to one. The automatic label should distinguish the new box from the existing one.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/edits.ts
- size: function
- cause: live count used as the label sequence
- confidence: sure

## A link points backward when its boxes overlap along the center line
- where: apps/guide-stoat/src/steps/31-themes/link.ts:33 (endsOf)
- scenario: Connect two 120-by-80 boxes on the same row, then move the target so its center is 100 units to the right of the source. Both centers are outside the opposite box. The source edge is 60 units right of its center and the target edge is only 40 units right of the source center. The resulting segment and arrow point left through the overlap. The segment should be suppressed when the edge crossings leave no gap.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/link.ts
- size: function
- cause: independent edge tests omit the ordering of crossings
- confidence: sure

## Add box remains enabled when its destination is locked
- where: apps/guide-stoat/src/steps/31-themes/edits.ts:32 (canAddBox)
- scenario: Lock the lane in the paint-order panel while it still has a free slot, then invoke Add box. The action is enabled and addBox calls scene.add under the locked lane, which treeEdits rejects by throwing. Locking the boxes layer likewise makes the insertion throw. The action should refuse with a reason before starting the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/edits.ts
- size: function
- cause: availability checks capacity but omits destination locks
- confidence: sure

## Canceling the color slider can overwrite Start's original fill
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:95 (HistoryBar)
- scenario: Paint Start with a custom color outside the six slider swatches, start moving the slider, and press Escape. The initial thumb value was coerced to zero, so the slider's rollback calls onInput with zero and replaces the original color with blue. A canceled drag should restore the original fill, including any gradient.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/toolbars.tsx, apps/guide-stoat/src/steps/31-themes/edits.ts
- size: function
- cause: slider position is used as the rollback snapshot for paint it cannot represent
- confidence: sure

## Start's color slider remains interactive when its target cannot be edited
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:108 (HistoryBar)
- scenario: Delete Start and move the slider. The control remains active and announces a swatch even though setBoxColor has no target. Locking Start or the boxes layer leaves the same control active and sends the edit to scene.update on a locked node. The control should be unavailable in both cases.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/toolbars.tsx, apps/guide-stoat/src/steps/31-themes/edits.ts
- size: function
- cause: editability is not checked for the fixed slider target
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/edits.ts
apps/guide-stoat/src/steps/31-themes/file.ts
apps/guide-stoat/src/steps/31-themes/fonts.ts
apps/guide-stoat/src/steps/31-themes/handle.ts
apps/guide-stoat/src/steps/31-themes/label.ts
apps/guide-stoat/src/steps/31-themes/lane.ts
apps/guide-stoat/src/steps/31-themes/link.ts
apps/guide-stoat/src/steps/31-themes/menus.ts
apps/guide-stoat/src/steps/31-themes/pages.ts
apps/guide-stoat/src/steps/31-themes/paint.ts
apps/guide-stoat/src/steps/31-themes/prefs.ts
apps/guide-stoat/src/steps/31-themes/preset.ts
apps/guide-stoat/src/steps/31-themes/properties.ts
apps/guide-stoat/src/steps/31-themes/rulers.ts
apps/guide-stoat/src/steps/31-themes/shell.ts
apps/guide-stoat/src/steps/31-themes/stencilDrop.ts
apps/guide-stoat/src/steps/31-themes/stencilHandler.ts
apps/guide-stoat/src/steps/31-themes/stencils.ts
apps/guide-stoat/src/steps/31-themes/theme.ts
apps/guide-stoat/src/steps/31-themes/toolbars.tsx
apps/guide-stoat/src/steps/31-themes/tools.ts

<!-- done: 5 findings, files read: 21 -->
