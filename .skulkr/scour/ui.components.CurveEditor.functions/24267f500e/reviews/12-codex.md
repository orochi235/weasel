## A vertical anchor drag changes x when the anchor starts outside the allowed x range
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:63 (dragAnchor)
- scenario: Zoom so a free anchor is just outside the visible x range, but within the 12 px grab radius from inside the plot. Grab it and drag straight up. The pointer has zero x travel, yet withAnchorMoved clamps the anchor's x to the edge. The same anchor's vertical arrow nudge preserves x. Dragging vertically should preserve x as well.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: function
- cause: drag applies both axis clamps even on an untouched axis
- confidence: sure

## A descending 1D curve draws but cannot accept a point on any segment
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:190 (pressOnCurve)
- scenario: Initialize a 1D function layer with points (1,1), (0.5,0.5), (0,0) on an inverted x axis and use the default click-curve mode. The curve draws left to right, but pressing between anchors never adds a point because the left list item's x always exceeds the right list item's x. Dragging the middle anchor horizontally also has no room under orderedX. The layer needs to support the supplied x order or explicitly establish ascending order at the API boundary.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/functionLayerTypes.ts
- size: design
- cause: ordered editing assumes an undeclared ascending-x invariant
- confidence: sure

## Dragging on a strict layer with a zero-width clamp can give two anchors the same x
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:96 (orderedX)
- scenario: Display existing anchors at x = 0, 0.5 and 1 on a layer constrained to a function, then narrow xClamp to [0.5, 0.5]. Drag the first anchor toward the second. The zero gap lets the first anchor land exactly at x = 0.5, so the curve can have two y values at that x. Empty insertion explicitly rejects that same collision. The drag should preserve the first anchor's x when it has no legal destination.
- evidence: read
- severity: medium
- size: function
- cause: zero gap turns strict neighbor bounds into inclusive bounds
- confidence: sure

## A keyframe gesture forgets a target it already followed through a list edit
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:68 (keyTracker)
- scenario: Drag an id-less key in [A, B, C]. Remove A while preserving the B and C objects, then move the pointer. The gesture follows B to index 0 and emits a drag at that index with count 2. Have the owner immutably copy the two keys while retaining their order, then move or release. The preview can still resolve B by the drag's latest index and count, but the gesture uses the original count 3, loses the target, and discards the edit. Handle drags use the same tracker.
- evidence: read
- severity: medium
- size: function
- cause: gesture tracker keeps the press-time index and count after a successful rebase
- confidence: sure

## An anchor gesture can resume on a different anchor after the original was deleted
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:62 (dragAnchor)
- scenario: Grab id-less B in [A, B, C], let the owner delete B, and move the pointer once so the layer clears the active anchor. Let the owner insert D to make [A, D, C], then move or release the pointer. The old length matches again, so the drag writes B's coordinates into D. Once a move detects that the target is gone, the rest of that gesture should leave the list alone.
- evidence: read
- severity: medium
- size: function
- cause: a failed target lookup clears only the visible active index
- confidence: sure

## A declined keyframe nudge can move focus to a different key
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:122 (settleFocus)
- scenario: Focus the first of three keys at times 0, 100 and 200 with the same value. Nudge it right by 200 and have the owner decline. The proposed moved key sorts after the existing key at 200 and has its exact screen position. On the next render the position check focuses that existing key despite the rejection. A second route is to decline a nudge whose destination index was already selected, then resize the plot: the changed screen coordinates satisfy the selection check. In both cases the next arrow reaches a different key.
- evidence: read
- severity: medium
- size: design
- cause: focus follow infers edit acceptance from geometry and selection without checking which key moved
- confidence: sure

## An unsettled focus request retains an unmounted editor's SVG
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:135 (FocusFollow)
- scenario: In a standalone editor, focus a key and make a reordering nudge that the controlled owner declines. Unmount the editor while the focus request is pending. The module variable still references the detached key and its DOM subtree until another keyframe layer renders or another nudge replaces the request. Unmount should release the request even if no other editor ever renders.
- evidence: read
- severity: low
- size: function
- cause: module-wide DOM reference has no unmount cleanup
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

<!-- done: 7 findings, files read: 10 -->
