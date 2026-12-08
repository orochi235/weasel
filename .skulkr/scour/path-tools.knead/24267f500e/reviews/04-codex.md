## Handle snapping ignores one direction of the opposite handle’s line
- where: packages/path-tools/src/handleSnap/handleSnap.ts:54 (handleSnapSource)
- scenario: With angle steps off and the other handle pointing right, drag a corner handle to 3° above the rightward ray. It stays at 3° because the source offers only 180°. The documented line through the other handle also contains the rightward ray, which should catch the drag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only one direction emitted for a line
- confidence: sure

## Negative angular steps silently disable handle snapping
- where: packages/path-tools/src/handleSnap/handleSnap.ts:58 (handleSnapSource)
- scenario: Set angleStep to -Math.PI / 4 and disable opposite. A handle at 43° stays there, although 45° is a multiple of the step. The option documents zero and nonfinite values as disabling steps, and the underlying stepAngles supports negative steps.
- evidence: read
- severity: low
- fix:
- size: line
- cause: guard rejects finite negative steps
- confidence: sure

## Directly retargeting the host carries selected anchor indices onto the new path
- where: packages/path-tools/src/host/createPathEditHost.ts:72 (createPathEditHost)
- scenario: With anchor 1 selected on path A, have the consumer call pathEdit.setEditingId('B') to open another selected path. The host announces B while still reporting A’s index 1. The canvas dep reads that index as B’s selection, so deleting selected anchors can delete an anchor on B that the user never selected. The dep clears selection on its own setEditingId path, which direct host writes bypass.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: anchor selection has no target identity
- confidence: sure

## The aggregate preset description omits its opt-in exceptions
- where: packages/path-tools/src/index.ts:5 (package documentation)
- scenario: A consumer follows the entry-point instructions to enable all families and expects handle snapping or Drape. The aggregate preset deliberately excludes both, so the corresponding edits never run until the consumer adds those presets separately.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation overstates preset coverage
- confidence: sure

## Changing the editable predicate does not notify path-edit subscribers
- where: packages/path-tools/src/host/usePathEditMode.ts:30 (usePathEditMode)
- scenario: Mount the hook with A open and subscribe a separate panel to the host. Rerender with an editable predicate that rejects A. The committed predicate makes editingId() return null, but the panel's subscription never fires, so it can continue displaying controls for A until an unrelated event.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: predicate changes bypass the host emitter
- confidence: sure

## Retargeting within the same mode emits an extra host notification
- where: packages/path-tools/src/host/createPathEditHost.ts:85 (createPathEditHost)
- scenario: The Draw target replaces path A with B by exiting to normal and entering path-edit on B. The host's modes subscription already reports both transitions. The final mode id equals the initial id, so the host then emits a third notification for the same final state even though the mode switch already reported it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: final mode id comparison misses intervening transitions
- confidence: sure

## Knead edits unselected paths when the selection has no kneadable operands
- where: packages/path-tools/src/knead/kneadTargets.ts:31 (kneadTargets)
- scenario: Select an image with no editable path and drag the brush over an unselected vector. The selected target lists are empty and Knead falls back to every eligible path, so it deforms the vector. The documented repository ruling limits the all-path fallback to an empty selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback tests eligible target count instead of selection count
- confidence: sure

## Knead’s brush affects geometry beyond its ring under non-uniform zoom
- where: packages/path-tools/src/knead/knead.ts:67 (worldRadius)
- scenario: With view scale {x: 2, y: 1} and radius 40 px, an anchor 30 world units horizontally from the brush center is 60 px from the ring center. pxReach gives a 40-world-unit radius, so the anchor moves despite sitting outside the painted brush. The text reach check uses the same oversized radius.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scalar world radius uses the larger axis extent
- confidence: sure

## Adjusting one Knead setting rewrites the other setting across the stroke
- where: packages/path-tools/src/knead/knead.ts:166 (kneadAction replay)
- scenario: Change Strength during a stroke, keeping Size fixed, then adjust Size in the last-operation panel. The original stroke used a different strength on early dabs. Replay passes the final strength to every dab even though the panel only changed Size, so early deformations change in strength too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dab history omits live parameters
- confidence: sure

## A brush that reaches text on its final move can leave the text untouched
- where: packages/path-tools/src/knead/knead.ts:90 (strokeFrom)
- scenario: Move from outside the text's drawn box by more than the brush radius to inside the box, then release without another move. Conversion tests the brush disc at the previous pointer position and commit never tests the last position, so the text survives despite the brush having reached its drawn box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text reach checks only the preceding position
- confidence: sure

## Files read

packages/path-tools/src/handleSnap/handleSnap.ts
packages/path-tools/src/host/createPathEditHost.ts
packages/path-tools/src/host/usePathEditMode.ts
packages/path-tools/src/icons.gen.ts
packages/path-tools/src/icons.table.ts
packages/path-tools/src/index.ts
packages/path-tools/src/kitSettings.ts
packages/path-tools/src/knead/knead.ts
packages/path-tools/src/knead/kneadTargets.ts

<!-- done: 10 findings, files read: 9 -->
