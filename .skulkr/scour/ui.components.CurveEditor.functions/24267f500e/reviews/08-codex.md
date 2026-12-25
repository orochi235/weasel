## Bezier handles jump to the pointer when dragged from their hit margin
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:126 (handleGesture)
- scenario: Press a visible handle a few pixels to its right, within its hit radius, then move straight up. The first move also shifts the handle right because the absolute pointer position becomes the control point. A vertical drag should retain the original x.
- evidence: read
- severity: medium
- size: function
- cause: absolute pointer coordinates used for a relative drag
- confidence: sure

## Keyframe handle preview returns to the wrong segment at the press position
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:125 (handleGesture)
- scenario: Grab the handle on the segment into key B, insert a key before both segment endpoints while keeping B by identity, then move away and back to the press. The away move previews at B's new index, but returning restores a drag at the old index and previews the easing on the preceding key. Release retargets B again.
- evidence: read
- severity: medium
- size: line
- cause: the reset branch restores a stale segment index
- confidence: sure

## Replacing a dragged item in place retargets the edit to its replacement
- where: packages/ui/src/components/CurveEditor/gestureTarget.ts:10 (trackedIndex)
- scenario: Press the middle of three keys, then have the consumer replace that key with a different key at the same index while retaining the other two. Releasing after a move writes the dragged key's time and value onto the replacement. Function anchors likewise move the replacement on the next pointer move. The gesture should stop editing when its item is removed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx, packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
- size: design
- cause: equal length is treated as evidence of item identity
- confidence: sure

## Disjoint clamp and plot ranges let anchors be edited outside the plot
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:106 (withAnchorMoved)
- scenario: Pan a plot to show x from 0 to 1 while a function layer is constrained to x from 2 to 3. In the default unordered mode, dragging a previously visible anchor as the window pans sends it to x=2, and clicking to insert in the window also creates an invisible anchor at x=2. No x satisfies both bounds, so the edit should leave x alone or decline insertion. Ordered curve presses already decline empty intersections.
- evidence: read
- severity: medium
- size: function
- cause: inverted intersection is fed to the clamp and empty insertion clamps ranges in sequence
- confidence: sure

## A single allowed x lets strict function insertion create duplicate x values
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:199 (withEmptyInsert)
- scenario: Use a strict function layer with click-empty insertion and narrow its xClamp to [0.5, 0.5]. Click twice at well-separated y positions. Both anchors are inserted at x=0.5, so the edited curve no longer describes a single value for that x. The second insertion should be refused.
- evidence: read
- severity: medium
- size: function
- cause: a zero-width clamp makes the strict gap zero and disables the neighbor check
- confidence: sure

## Re-sorting a clipped key out of view leaves focus on a different key
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:108 (followFocus)
- scenario: Enable clip in a plot showing times 0 through 10 with keys at 2 and 5. Focus the first key and nudge it right with step.x=10. It sorts after the second key and is clipped, so the old focused index now names the key at 5. The next arrow edits that unrelated key. Focus should move to a stable editor target when the edited mark disappears.
- evidence: read
- severity: medium
- size: function
- cause: positional mark reuse and no focus fallback for a missing destination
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
