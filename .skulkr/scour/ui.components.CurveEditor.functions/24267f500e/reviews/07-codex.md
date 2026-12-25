## Empty-space insertion can add an anchor outside the visible x range
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:191 (withEmptyInsert)
- scenario: With a plot showing x=0–1 and a click-empty layer constrained to x=2–3, click at x=0.5. The click adds an offscreen anchor at x=2 even though no x satisfies both bounds. The press should leave the points unchanged.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: function
- cause: sequential clamping into disjoint ranges
- confidence: sure

## Vertical dragging can move a pinned endpoint horizontally in a zoomed plot
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:109 (withAnchorMoved)
- scenario: Give a layer xClamp [0, 10], pinned-x endpoints at 0 and 10, and display the x window [0.1, 10]. Grab the first endpoint within the anchor hit radius of the left edge and drag vertically. Its x becomes 0.1 even though it is pinned at 0.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: line
- cause: plot clipping applied to the pinned coordinate
- confidence: sure

## A bezier handle jumps toward the pointer when grabbed off center
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:126 (handleGesture)
- scenario: Grab a bezier handle a few pixels above its center within the handle hit radius, then move horizontally. The handle changes y because the pointer's absolute y is written as the handle's y. Returning exactly to the press restores the initial bezier, so there is also a discontinuity around the press.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: absolute pointer position used for handle movement
- confidence: sure

## Returning a key drag to its starting point can still change its time
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:156 (keyGesture)
- scenario: With a 100-pixel plot showing time 0–1, a key at 0.48, and snapX [0.5], drag the key away and release back at the exact press position. Release is still a move, so the snap commits time 0.5 even though the pointer returned to the start. Dropping where the drag started should leave the key untouched.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: snapping reapplied at zero displacement
- confidence: sure

## Replacing an item during a drag transfers the edit to its replacement
- where: packages/ui/src/components/CurveEditor/gestureTarget.ts:10 (trackedIndex)
- scenario: In a controlled editor, replace one dragged key with a newly inserted key at a different time while keeping the same total count and retaining the other key objects. On the next pointer move, the gesture edits the new key at the old index using the removed key's starting coordinates. The drag should stop editing once its target disappears. Function anchors share this fallback.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/gestureTarget.ts, packages/ui/src/components/CurveEditor/createFunctionLayer.tsx, packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: design
- cause: equal list length treated as evidence of item identity
- confidence: sure

## A strict function layer accepts duplicate x coordinates when its clamp has zero width
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:199 (withEmptyInsert)
- scenario: In a plot showing 0–1, set constrain to function and xClamp to [0.5, 0.5], then click twice at different y values on a newly empty layer. The default click-curve mode bootstraps through empty insertion, which creates two anchors at x=0.5 with different y values. The second insert should be rejected because the span cannot hold a second distinct x.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: function
- cause: strict insertion checks skipped when the computed gap is zero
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

<!-- done: 6 findings, files read: 10 -->
