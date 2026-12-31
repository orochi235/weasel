## A strict curve can acquire two anchors at the same x by dragging
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:96 (orderedX)
- scenario: Use a function-constrained layer with xClamp [0.5, 0.5], a plot spanning [0, 1], and anchors at x = 0, 0.4, 0.6, 1. Drag each inner anchor to x = 0.5 at different y values. The first can move there and the second can then land on it, creating a vertical segment. A function-constrained drag must retain distinct x positions, as insertion already does with this zero-width clamp.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: function
- cause: zero-width layer bounds reduce the strict separation to zero
- confidence: sure

## Negligible horizontal travel can retime an anchor during a vertical drag
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:63 (dragAnchor)
- scenario: In a strict layer with x range [0, 1], put an anchor at x = 0.0005 beside one at x = 0. Drag the x = 0.0005 anchor straight up without moving the pointer horizontally. Its x jumps to 0.001. ArrowUp on the same anchor preserves its x. Following the pointer's displacement should keep the untouched coordinate fixed.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
- size: function
- cause: drag reapplies bounds on an axis with zero travel
- confidence: sure

## Making a function layer noninteractive mid-drag still saves the drag
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:60 (dragAnchor)
- scenario: Start dragging an anchor on a controlled FunctionLayer, then set interactive to false after the first preview. Further pointer moves leave the draft alone, but pointerup commits that draft. A change to read-only during the gesture should end the edit without saving its tentative move, as the editor's read-only hold does.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/FunctionLayer.tsx, packages/ui/src/components/CurveEditor/useLayerGesture.ts
- size: design
- cause: live interactivity gates movement without canceling the edit
- confidence: sure

## A keyframe gesture loses a copied key after it has already followed a list resize
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:68 (keyTracker)
- scenario: Drag the middle of three keys without ids. Have the controlled owner remove the first key while preserving the dragged object. Move the pointer, so the gesture correctly follows the key to index 0 and writes a drag with count 2. Have the owner clone the two remaining key objects while round-tripping that drag. The renderer can still resolve the preview at index 0 using count 2, but the next move or release discards it using the original count of 3. The fallback should use the most recent confirmed index and count.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: gesture tracker retains the press-time index and length
- confidence: sure

## A click without pointer travel can overwrite a live keyframe update
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:78 (settleDrag)
- scenario: Press the key at t = 500 and value = 2. While the pointer is held still, have the controlled owner update that key to value = 3, keeping its id and spreading the existing layer state to retain the drag. Release at the press. The terminal handler writes value = 2 from the press-time drag, overwriting the owner's update. A selection click with no travel should preserve the refreshed coordinates.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: a selection press installs a coordinate edit that is applied even without motion
- confidence: sure

## A declined key nudge can transfer focus to another key on a later render
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:122 (settleFocus)
- scenario: Extend the declining-owner focus test with keys at t = 400 and 500, step.x = 200, selectedKey = 1 and focus on key 0. Decline ArrowRight, then update only key 1's value while keeping focus and selection unchanged. The pending request sees changed mark positions and aria-current on index 1, so it moves focus to the unrelated key. Focus should remain on key 0. If the editor unmounts following the declined edit, the same pending slot retains the detached mark and its parent subtree until another keyframe layer renders or overwrites the slot.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: design
- cause: a global focus request outlives its edit and treats any later geometry change as acceptance
- confidence: sure

## A missed function anchor can resume dragging a different anchor
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:62 (dragAnchor)
- scenario: Drag the middle anchor of three anchors without ids. The controlled owner removes it and a pointer move correctly clears activeIndex. Before release, the owner adds a new anchor so the list has three again. The next pointer move uses the old index by the same-length fallback, moving a different anchor even though the gesture had already observed its target disappear.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
- size: line
- cause: target loss clears the visual state without ending target tracking
- confidence: sure

## Descending 1D anchors cannot be dragged in x and get new anchors in the wrong order
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:94 (orderedX)
- scenario: Supply a 1D function layer with x values [1, 0.5, 0] in a plot spanning [0, 1]. The layer draws the descending curve. Drag the middle anchor to x = 0.6 and it stays at 0.5 because the allowable interval is computed as [1, 0]. With click-empty instead, adding x = 0.75 inserts ahead of x = 1. The documented 1D order rule should preserve descending order, or the layer should require and enforce ascending input.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts, packages/ui/src/components/CurveEditor/functionLayerTypes.ts
- size: design
- cause: edit algorithms assume ascending coordinates without an ascending-input contract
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
