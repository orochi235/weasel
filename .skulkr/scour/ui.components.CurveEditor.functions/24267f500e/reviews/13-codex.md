## A strict drag can put two anchors at the same x
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:96 (orderedX)
- scenario: On a function curve with anchors at x = 0.4 and 0.6, change xClamp to [0.6, 0.8] and drag the first anchor right. The layer's lower bound and the next anchor both give 0.6, so epsilon becomes zero and the move creates two different y values at x = 0.6. The first anchor should retain its x when the allowed room contains no strictly ordered position.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: zero spacing permitted by strict movement
- confidence: sure

## A vertical drag pulls a function anchor sideways into newly restricted bounds
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:63 (dragAnchor)
- scenario: Start a vertical drag of an anchor at x = 0.5 and narrow the layer's xClamp to [0.6, 1] during the edit. With no horizontal travel, the next move still feeds 0.5 into the horizontal clamp and shifts the anchor to 0.6. The vertical keyboard path explicitly preserves x on the same state. A vertical drag should likewise preserve x without horizontal travel.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: clamping the untouched drag axis
- confidence: sure

## A keyframe drag loses an unnamed key after a tracked insertion followed by a copy
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:67 (keyTracker)
- scenario: Drag the second unnamed key of a two-key layer. The owner inserts a key before it while retaining the original key objects, and the next move follows the key to index 2. The owner then copies those three keys without reordering them. The following move or release drops the edit because the tracker still compares against the original count of two. It should use the last tracked position and count, as the preview resolves the copied list using the latest drag metadata.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: tracking fallback frozen at pointer-down
- confidence: sure

## Disabling a function layer during a drag still commits its pending edit
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:69 (dragAnchor)
- scenario: Drag an anchor or insert one by pressing the curve, then set the FunctionLayer's interactive prop to false before release. The gesture stops applying moves, but release clears activeIndex and commits the pending coordinate change or insertion. A layer that becomes read-only during the edit should cancel its pending edit, as the editor does when its hold starts during a drag.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/FunctionLayer.tsx, packages/ui/src/components/CurveEditor/CustomLayer.tsx
- size: design
- cause: interactivity checked only for moves
- confidence: sure

## A function anchor can jump right on ArrowLeft after its bounds change
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:236 (withAnchorNudged)
- scenario: Leave an anchor at x = 0.4 when xClamp changes to [0.5, 1] on a plot spanning [0, 1]. ArrowLeft proposes x = 0.395 but the drag clamp instead puts it at x = 0.5. An arrow pointing away from the permitted room should leave the anchor where it is, as the keyframe nudge does for a key already outside its bounds.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: drag clamp can reverse a nudge
- confidence: sure

## An ignored key nudge can move focus after a later unrelated edit
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:141 (FocusFollow)
- scenario: Focus key 0, press an arrow that would move it past key 1, and let the controlled owner decline the proposal. Focus stays at key 0, but the request for index 1 remains pending. With focus still there, let the owner separately update key 1's value and select it. The changed drawing and aria-current satisfy the stale request, so focus jumps to key 1 as if the original nudge had been accepted. The declined nudge should no longer own focus.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: pending focus outlives its edit
- confidence: sure

## A declined reorder can focus a different key already at the proposed position
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:125 (settleFocus)
- scenario: Focus the first of three keys at times 0, 4, and 10, all with the same value. Set the horizontal step to 10 and press ArrowRight. The proposal sorts the moved key after the existing key at time 10. If the owner declines it, index 2 still shows the original key at time 10, but the position check accepts that unchanged mark and moves focus to it. Focus should stay on the first key after the declined edit.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: matching coordinates treated as acceptance
- confidence: sure

## A drag resumes after its identified anchor disappears
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:62 (dragAnchor)
- scenario: Begin dragging an anchor with an id. Have the controlled owner remove the anchor, then move the pointer so the gesture sees it missing and clears activeIndex. Restore the anchor through an owner update before releasing the pointer. The next move finds the id again and edits the restored point using the old press offset. The documented drag lifetime ends when the id disappears, so restoring the point should require a new press to move it. Keyframe and handle gestures similarly call lostDrag without retiring their trackers.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: target loss clears state without retiring gesture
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

<!-- done: 8 findings, files read: 10 -->
