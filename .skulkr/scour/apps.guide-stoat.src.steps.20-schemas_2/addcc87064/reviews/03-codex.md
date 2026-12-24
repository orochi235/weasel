## Connection snapping offers hidden boxes as targets
- where: apps/guide-stoat/src/steps/20-schemas/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work in Paint order, then drag Start's connector near Work's former center. The source still offers a center mark and pulls the preview to it, but the release picker skips hidden nodes. Hidden boxes should offer no center target.
- evidence: read
- severity: medium
- size: line
- cause: render-order iteration without an effective visibility check
- confidence: sure

## Rounded boxes are pickable in their empty corners
- where: apps/guide-stoat/src/steps/20-schemas/drawBox.ts:55 (BOX_PAINTER)
- scenario: Zoom in and click just inside the rectangular corner of Start, outside its rounded path and beyond the screen pick tolerance from the stroke. The point picker uses the rectangular fallback because the painter supplies no silhouette, so it selects Start through empty space.
- evidence: read
- severity: low
- size: function
- cause: rounded path declared only for paint
- confidence: sure

## Recolor throws when any box is locked
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:48 (recolor)
- scenario: Lock Work in Paint order and choose Edit → Recolor. The enabled command includes Work in its batch, and the scene rejects the data write to Work and rolls back the batch. The action should check whether its rotation can run before offering it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/commands.ts
- size: function
- cause: global edit omits lock preflight
- confidence: sure

## Add box remains enabled when the boxes layer is locked
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:34 (addBox)
- scenario: Lock the boxes layer in Paint order with an empty row slot and press B or click Add box. The action only checks available row capacity, so the call reaches scene.add and throws on the locked layer. The command should refuse before trying to insert.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: function
- cause: destination lock omitted from availability check
- confidence: sure

## Start's color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:68 (setBoxColor)
- scenario: Lock Start in Paint order, then move Start's color slider. The slider remains interactive and its input callback reaches scene.update, which throws on the lock. The control should refuse color changes while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: function
- cause: color input checks node role but omits lock state
- confidence: sure

## Open installs documents outside the schema the editor can render
- where: apps/guide-stoat/src/steps/20-schemas/file.ts:29 (openFromFile)
- scenario: Save stoat.json from Chapter 23 and open it in Chapter 20. Both use the same engine envelope, but Chapter 23 saves page groups with undefined data. The generic decode call validates the engine snapshot shape and accepts these nodes. The chapter then installs them, and its role readers dereference data without a guard, for example when Add box evaluates addedBoxesOf over the render order. An incompatible file should be refused before replacing the current scene.
- evidence: read
- severity: medium
- size: function
- cause: generic snapshot type arguments substitute for application validation
- confidence: likely

## A locked box can advertise a connector snap that cannot commit
- where: apps/guide-stoat/src/steps/20-schemas/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Lock Done in Paint order and drag a connector from Start toward Done's center. The preview snaps to Done and shows a center mark, while the release's nodeAtPoint picker skips locked nodes and creates no link. The offered center should follow the release's target eligibility.
- evidence: read
- severity: low
- size: line
- cause: snap candidate enumeration omits the picker's lock gate
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/TreePanel.tsx
apps/guide-stoat/src/steps/20-schemas/arrange.ts
apps/guide-stoat/src/steps/20-schemas/centers.ts
apps/guide-stoat/src/steps/20-schemas/commands.ts
apps/guide-stoat/src/steps/20-schemas/connect.ts
apps/guide-stoat/src/steps/20-schemas/drawBox.ts
apps/guide-stoat/src/steps/20-schemas/edits.ts
apps/guide-stoat/src/steps/20-schemas/file.ts
apps/guide-stoat/src/steps/20-schemas/handle.ts
apps/guide-stoat/src/steps/20-schemas/menus.ts
apps/guide-stoat/src/steps/20-schemas/paint.ts
apps/guide-stoat/src/steps/20-schemas/prefs.ts
apps/guide-stoat/src/steps/20-schemas/preset.ts
apps/guide-stoat/src/steps/20-schemas/rulers.ts
apps/guide-stoat/src/steps/20-schemas/tools.ts

<!-- done: 7 findings, files read: 15 -->
