## Open accepts snapshots whose node data crashes Stoat's painters
- where: apps/guide-stoat/src/steps/46-chart/file.ts:35 (openFromFile)
- scenario: Open a structurally valid scene JSON with a mark whose data is {"role":"box"} and has no stroke or fill. The generic document decoder accepts the node payload and Open reports success, then BOX_PAINTER.bounds dereferences the missing stroke. Open should reject incompatible node data before replacing the current document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/document.ts
- size: function
- cause: generic type arguments substitute for runtime data validation
- confidence: likely

## Links between overlapping boxes can point away from their destination
- where: apps/guide-stoat/src/steps/46-chart/link.ts:34 (endsOf)
- scenario: Put two 120-unit-wide boxes on the same horizontal centerline with their centers 80 units apart, then connect the left box to the right box by releasing over the exposed part of the right box. Measured from the source center, the start is at x=60 and the arrowhead is at x=20, so the arrow points left. There is no exposed gap along the centerline and the link should not draw a reversed segment.
- evidence: read
- severity: medium
- size: line
- cause: no check that the clipped endpoints preserve centerline order
- confidence: sure

## Add box stays enabled when its lane is locked
- where: apps/guide-stoat/src/steps/46-chart/edits.ts:32 (canAddBox)
- scenario: Lock the empty lane in Paint order, then click Add box. The action is enabled because there is room, but scene.add refuses the locked parent and throws. The command should report that the lane is locked.
- evidence: read
- severity: medium
- size: line
- cause: availability checks capacity but skips the scene lock
- confidence: sure

## The history toolbar attempts to repaint a locked Start box
- where: apps/guide-stoat/src/steps/46-chart/toolbars.tsx:103 (HistoryBar)
- scenario: Lock Start in Paint order and move the color slider. The slider remains editable and setBoxColor reaches scene.update, which throws on the lock. The slider should be unavailable while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/edits.ts
- size: line
- cause: the slider bypasses operand eligibility and has no lock check
- confidence: sure

## Canceling the color slider can replace a gradient with blue
- where: apps/guide-stoat/src/steps/46-chart/toolbars.tsx:90 (HistoryBar)
- scenario: In the opening document, use Recolor until Done's gradient rotates onto Start. Start's color slider displays the first blue stop because colorIndexOf returns -1. Drag it and cancel. The slider sends its starting index back to onInput and Stoat writes solid blue instead of restoring the gradient.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/edits.ts
- size: function
- cause: rollback uses a palette index that cannot represent the original fill
- confidence: sure

## Modified clicks on a connection handle have no absorbing binding
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:120 (connectContribution)
- scenario: Shift-click the handle without crossing the drag threshold. The exclusive pointer claim still takes the press, but the no-op click binding matches only unmodified clicks. The claimed click has no consumer and can issue the development warning the grab action exists to prevent.
- evidence: read
- severity: low
- size: line
- cause: handle claim and click binding accept different modifier sets
- confidence: likely

## Files read

apps/guide-stoat/src/steps/46-chart/connect.ts
apps/guide-stoat/src/steps/46-chart/cursors.ts
apps/guide-stoat/src/steps/46-chart/document.ts
apps/guide-stoat/src/steps/46-chart/drawBox.ts
apps/guide-stoat/src/steps/46-chart/edits.ts
apps/guide-stoat/src/steps/46-chart/exporting.ts
apps/guide-stoat/src/steps/46-chart/file.ts
apps/guide-stoat/src/steps/46-chart/fonts.ts
apps/guide-stoat/src/steps/46-chart/handle.ts
apps/guide-stoat/src/steps/46-chart/icons.ts
apps/guide-stoat/src/steps/46-chart/label.ts
apps/guide-stoat/src/steps/46-chart/lane.ts
apps/guide-stoat/src/steps/46-chart/large.ts
apps/guide-stoat/src/steps/46-chart/link.ts
apps/guide-stoat/src/steps/46-chart/menus.ts
apps/guide-stoat/src/steps/46-chart/paint.ts
apps/guide-stoat/src/steps/46-chart/prefs.ts
apps/guide-stoat/src/steps/46-chart/preset.ts
apps/guide-stoat/src/steps/46-chart/properties.ts
apps/guide-stoat/src/steps/46-chart/rulers.ts
apps/guide-stoat/src/steps/46-chart/shell.ts
apps/guide-stoat/src/steps/46-chart/stencilDrop.ts
apps/guide-stoat/src/steps/46-chart/stencilHandler.ts
apps/guide-stoat/src/steps/46-chart/stencils.ts
apps/guide-stoat/src/steps/46-chart/theme.ts
apps/guide-stoat/src/steps/46-chart/toolbars.tsx
apps/guide-stoat/src/steps/46-chart/tools.ts

<!-- done: 6 findings, files read: 27 -->
