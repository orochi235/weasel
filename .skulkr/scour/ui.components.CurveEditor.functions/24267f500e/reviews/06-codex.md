## A Bézier handle jumps toward the pointer when grabbed off center
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:114 (handleGesture)
- scenario: Press a few pixels above a handle on a rising segment and move one pixel horizontally. The handle also moves vertically to the pointer's y, changing the easing despite zero vertical travel. It should retain the initial grab offset, as the key drag does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absolute pointer position used as the handle center
- confidence: sure

## An in-flight drag can transfer to a replacement point
- where: packages/ui/src/components/CurveEditor/gestureTarget.ts:7 (trackedIndex)
- scenario: During a key drag, a controlled timeline removes the grabbed key and inserts another at the same index in one update, keeping the other key objects. The missing identity falls back to the same index because the length stayed the same, and releasing applies the pending move to the replacement. The deleted target's gesture should edit nothing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx, packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
- size: design
- cause: unchanged list length treated as evidence of target continuity
- confidence: sure

## An upper function curve blocks deletion of a lower anchor
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:115 (hitTest)
- scenario: Right-click an unlocked lower-layer anchor that lies on an upper editable curve, away from its anchors, where a new upper anchor could be inserted. The upper layer reports a curve hit, so context-menu dispatch stops there. Its deletion handler ignores the curve hit, leaving the lower anchor in place. The insertion-only hit should leave the deletion event available to the lower anchor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerDispatch.ts, packages/ui/src/components/CurveEditor/layerTypes.ts
- size: design
- cause: insertion hit reused as context-menu ownership
- confidence: sure

## Dragging a pinned-x endpoint can move it past its neighbor
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:108 (withAnchorMoved)
- scenario: An ordered layer has x positions [0.39, 0.395, 1], xClamp [0.39, 1], and a plot window [0.4, 1]. On a 300-pixel plot the first anchor is five pixels outside the window and can be grabbed at the edge. Drag it vertically, far enough to initiate a drag. Its x becomes 0.4, crossing its neighbor and leaving the list out of order. A pinned-x endpoint should retain its x here.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint pin clamped to the viewport ahead of ordering
- confidence: sure

## Empty clicks add invisible anchors when the layer is outside the plot window
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:191 (withEmptyInsert)
- scenario: A 2D click-empty layer has xClamp [0, 0.3] and the editor pans to [0.5, 1]. Clicking x=0.7 inserts an anchor at x=0.3, outside the visible plot, and may consume the layer's last available point. With no intersection between its bounds and the plot, the layer should decline the insertion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sequential clamps without intersection validation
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
