## A one-step hold draws a diagonal at the end of a segment with a small value change

- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:30 (refined)
- scenario: Plot keys at (0, 0) and (1, 0.01) with incoming easing { steps: 1 } on a 320-by-100 plot over y=0..2. The half-pixel jump fails the vertical refinement test, so the last 20 pixels draw and hit-test as a ramp even though playback holds the previous value all the way to the key.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/keyframeCurve.ts
- size: function
- cause: jump localization depends on vertical size
- confidence: sure

## Adding an anchor twice can duplicate it when the owner copies the new point and updates a neighbor

- where: packages/ui/src/components/CurveEditor/pointsPart.ts:77 (addedPoint)
- scenario: During a CurveEditor insertion drag, onInput copies the returned points and adjusts an existing neighbor to keep the curve normalized. On the next move the inserted point has lost its object identity and the changed neighbor defeats the content match. The edit still thinks insertion is pending, so it splices another point into the owner's list. It should move the point already inserted, or end the edit if it cannot identify that point.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/pointsPart.ts
- size: function
- cause: a written insertion remains pending when copied alongside a neighbor edit
- confidence: sure

## A setCurve operation drops changes to anchor IDs

- where: packages/ui/src/components/CurveEditor/setCurveOp.ts:61 (controlPointsEqual)
- scenario: Replace an anchor's temporary ID with its persistent ID while keeping its coordinates and lock state. createSetCurveOp returns an operation whose apply reports no change and never calls setValue. The old ID remains in place and history cannot undo or redo the ID change, even though CurveEditor uses IDs to track anchors.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/setCurveOp.ts
- size: line
- cause: structural equality omits the anchor ID
- confidence: sure

## Undoing a key handled by two layers can apply a change the first layer declined

- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:75 (settle)
- scenario: Two CustomLayers start at 0 and propose 1 on Enter without preventing the default. The top layer ignores its proposal and the bottom layer accepts. dispatchKey passes the proposed top value of 1 into the bottom edit's before snapshot. Only the bottom proposal lands, so settle attributes the difference between the top's proposed 1 and its actual 0 to the bottom edit. Undo sends 1 to the top layer even though its state never changed. If both layers accept but the top normalizes 1 to 2, undoing the bottom likewise sends the unnormalized 1 to the top when the writes arrive in separate renders.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerDispatch.ts, packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: design
- cause: proposed values used as accepted history baselines
- confidence: sure

## An easing peak between baseline samples can disappear from both the graph and its hit targets

- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:30 (refined)
- scenario: On a segment from value 0 to 1, supply a function easing that holds 0 until progress 0.5, rises linearly to 0.8 at 0.53125, returns to 0 at 0.5625, then ramps to 1. The two baseline samples bracketing the peak have equal y, so refinement never evaluates the peak. The graph draws a flat chord, and a press on the actual peak misses even when it is 80 pixels above that chord.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeCurve.ts
- size: function
- cause: subdivision ignores interior curvature when endpoint heights agree
- confidence: sure

## Undoing a drag can roll back an independent update made during the drag

- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:75 (settle)
- scenario: Start dragging an anchor on layer A. While the pointer is held, a separate control or timer updates layer B and its new state renders. Release A and undo. The step compares B with the snapshot from pointerdown and restores B as well, even though B's update was independent of A's edit. The history contract groups layers the edit changed, so B's independently committed value should survive.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/useLayerHistory.ts, packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: design
- cause: a drag's snapshot attributes all intervening layer changes to that edit
- confidence: sure

## Removing the key under a drag transfers its selection to its neighbor

- where: packages/ui/src/components/CurveEditor/keyframeEdits.ts:65 (resolvedDrag)
- scenario: With keys A, B, C, begin dragging B, which is selected at index 1. The owner refreshes the keys to A, C and preserves the editor's selection and drag fields. The tracked B is gone, so resolvedDrag clears the drag but keeps selectedKey at 1. keyMarks now presents C as selected even though no one selected it. A handle drag similarly transfers selection to the segment into C and can show its handles.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: losing the tracked key clears the drag but leaves its index-based selection
- confidence: sure

## Files read

packages/ui/src/components/CurveEditor/keyframeCurve.ts
packages/ui/src/components/CurveEditor/keyframeEdits.ts
packages/ui/src/components/CurveEditor/keyframeMarks.tsx
packages/ui/src/components/CurveEditor/layerCtx.ts
packages/ui/src/components/CurveEditor/layerDispatch.ts
packages/ui/src/components/CurveEditor/layerHost.ts
packages/ui/src/components/CurveEditor/layerMarks.ts
packages/ui/src/components/CurveEditor/layerTypes.ts
packages/ui/src/components/CurveEditor/pointsPart.ts
packages/ui/src/components/CurveEditor/presets.ts
packages/ui/src/components/CurveEditor/setCurveOp.ts
packages/ui/src/components/CurveEditor/useLayerGesture.ts
packages/ui/src/components/CurveEditor/useLayerHistory.ts
packages/ui/src/components/CurveEditor/useLayerPresses.ts

<!-- done: 7 findings, files read: 14 -->
