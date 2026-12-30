## A drag can resume on a replacement point after losing its target
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:61 (dragAnchor)
- scenario: Drag the anonymous middle point of a three-point controlled curve. The owner deletes it, and the next move clears the active index. Before release the owner inserts a different point, restoring the list to three. The next move falls back to the old index and applies the deleted point's drag to its replacement. Once the drag loses its target it should stop applying edits.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx, packages/ui/src/components/CurveEditor/gestureTarget.ts
- size: function
- cause: a failed target lookup does not terminate tracking
- confidence: sure

## A key drag can show the correct preview and discard it on release
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:71 (keyTracker)
- scenario: Start dragging an anonymous middle key. The owner inserts an earlier key while preserving key objects. Move again so the drag records the target's shifted index and the new count. The owner then clones the keys without changing their order or count and preserves the drag state. The preview still follows the target at its shifted index through resolvedDrag, but a stationary release discards the edit because keyTracker compares the copied list against the press-time count.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: function
- cause: gesture and preview resolve anonymous keys against different snapshots
- confidence: sure

## A declined key nudge can move focus on a later unrelated render
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:122 (settleFocus)
- scenario: Focus the key at time 400 and nudge it right past the selected key at 500, proposing time 600. The controlled owner declines the edit, so focus initially stays at index 0. With focus still there, zoom the plot. The marks' SVG coordinates change, and the already-selected key at index 1 now passes the acceptance check. Focus moves to the key at 500 and the next arrow edits it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeMarks.tsx
- size: design
- cause: pending focus survives a declined edit and treats geometry changes as acceptance
- confidence: sure

## Dragging a function anchor on a collapsed plot axis overwrites its hidden coordinate
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:63 (dragAnchor)
- scenario: A FunctionLayer shows an anchor at (0.25, 0.5) with xRange=[0.5, 0.5] and yRange=[0, 1]. The plot projects all x values to its center, so the anchor remains visible and draggable. Drag it vertically and its stored x becomes 0.5, even though the plot supplies no horizontal information. Reopening the range reveals a horizontal move the user did not make.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: function
- cause: drag clamps both coordinates even on an axis with no span
- confidence: sure

## Clicking a key can overwrite a controlled update made while the pointer is down
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:78 (settleDrag)
- scenario: Press the key at time 500 and value 10, carrying its drag state back through onInput. The owner updates that same key's value to 12 while preserving the drag metadata, as when a value field or a document refresh updates the track. Release without moving. The press-time drag contains value 10 and settleDrag writes it back over 12. Selecting a key without moving it should preserve the owner's value. A stationary click on a handle similarly restores its press-time easing over an owner's easing update.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeEdits.ts
- size: function
- cause: the initial selection also records a committable positional edit
- confidence: sure

## Files read

packages/ui/src/components/CurveEditor/anchorRules.ts
packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
packages/ui/src/components/CurveEditor/functionCurve.ts
packages/ui/src/components/CurveEditor/functionLayerTypes.ts
packages/ui/src/components/CurveEditor/functionMarks.tsx
packages/ui/src/components/CurveEditor/gestureTarget.ts
packages/ui/src/components/CurveEditor/hitTest.ts
packages/ui/src/components/CurveEditor/index.ts

<!-- done: 5 findings, files read: 10 -->
