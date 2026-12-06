## CurveEditor masks the caller's normalized preview during a drag
- where: packages/ui/src/components/CurveEditor/CurveEditor.tsx:100 (CurveEditor)
- scenario: Pass onInput that rounds each dragged anchor's y to tenths and writes the rounded points back as value. While dragging, the plot shows the unrounded pointer position and can commit it, then jumps to the rounded value on release. The edit protocol says the caller owns the preview when it supplies onInput.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local held points override controlled value
- confidence: sure

## Locked anchors override the held plot's cursor
- where: packages/ui/src/components/CurveEditor/CurveEditor.module.css:69 (.anchor.locked)
- scenario: Give an anchor locked: true and show the editor read-only with a reason. Hover that anchor. It displays a not-allowed cursor instead of the default cursor applied to the held plot and its other marks. Both selectors have specificity (0,2,0), so the later anchor rule wins.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equal-specificity cursor rules in reverse priority order
- confidence: sure

## Moving the Rim Contour seam can reverse the spline's first segment
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:135 (seamBounds)
- scenario: With the seam at x=0.25, drag the nearest bevel and spline interior anchors to x=0.247 and x=0.253. Both edits fit the function layers' own gaps. The seam bounds now come out as [0.257, 0.243]. Touch and move the seam grip, or change Initial Bevel Width. Both clamps resolve to 0.257, and withEnds puts the first spline point to the right of its second point. The seam should stay between the interior anchors and preserve ascending x.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independently editable neighbors can invert the clamp interval
- confidence: sure

## A synchronously accepted curve insertion becomes its own undo and cancel baseline
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:127 (onSvgPointerDown)
- scenario: Render a controlled FunctionLayer whose onInput synchronously updates state using flushSync. Press the middle of a straight two-point curve in click-curve mode and hit Escape. The new point remains, and the restored state can still mark it active. Releasing and undoing instead can restore the already-inserted active point. Both paths should return to the two original points. dispatchPress publishes the insertion before returning a claimed gesture, and the host takes a fresh snapshot after that publish instead of using the snapshot it took before the press.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: claimed gestures snapshot state after publishing their first edit
- confidence: sure

## A refused read-only edit can erase redo history
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:99 (settleEdit)
- scenario: Edit a FunctionLayer with history enabled, undo, then switch to readOnly with a reason and readOnlyPresses enabled. Have the consumer decline edits while read-only as documented. Focus a movable anchor and press an arrow. The layer produces a nudge and the editor records it even though the caller declines it, clearing the redo branch. Returning to editable mode should still allow redo. The gesture record callback has the same missing hold check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: history recording is gated by the history flag alone
- confidence: sure

## Plot history handles undo keys already consumed by a child
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:133 (onSvgKeyDown)
- scenario: After making a curve edit, focus an embedded text field in a foreignObject child whose handler prevents default on Cmd/Ctrl+Z to undo its own text. The event bubbles and the plot undoes the curve edit too. A handled key should leave plot history alone. The host checks whether a drag is busy before invoking history, without checking whether the event was already prevented.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: key routing ignores incoming defaultPrevented
- confidence: sure

## Files read

packages/ui/src/components/CurveEditor/CurveEditor.module.css
packages/ui/src/components/CurveEditor/CurveEditor.pointPlotter.stories.tsx
packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx
packages/ui/src/components/CurveEditor/CurveEditor.tsx
packages/ui/src/components/CurveEditor/CurveFill.tsx
packages/ui/src/components/CurveEditor/CustomLayer.tsx
packages/ui/src/components/CurveEditor/Diamond.tsx
packages/ui/src/components/CurveEditor/FunctionLayer.tsx
packages/ui/src/components/CurveEditor/KeyframeLayer.tsx
packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.module.css
packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx
packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx

<!-- done: 6 findings, files read: 12 -->
