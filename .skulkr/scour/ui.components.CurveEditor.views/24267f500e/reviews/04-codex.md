## Keyboard context menus miss the focused curve anchor
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:159 (onSvgContextMenu)
- scenario: Focus a deletable anchor and invoke the browser context-menu key (or Shift+F10). The handler hit-tests the synthesized mouse coordinates, which can be at the target's lower-left or zero, instead of the focused anchor. The documented keyboard equivalent to right-click can open the browser menu or act on a different mark.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerDispatch.ts
- size: function
- cause: context menu routed by pointer coordinates only
- confidence: likely

## A held editor can still show grab cursors on its marks
- where: packages/ui/src/components/CurveEditor/CurveEditor.module.css:18 (held cursor rules)
- scenario: Hover a focusable anchor in a disabled editor with a reason. The disabled descendant rule and the later .anchor.locked, .anchor.active or .anchor.pinned rules have equal specificity, so a pinned anchor still shows default instead of not-allowed. In a read-only editor, an active or locked mark likewise overrides the held default. Custom marks can also supply competing cursor rules.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: held descendant cursor loses the cascade
- confidence: sure

## CurveEditor commits raw drag points after the caller normalized them
- where: packages/ui/src/components/CurveEditor/CurveEditor.tsx:100 (CurveEditor)
- scenario: An onInput handler rounds y to quarters and writes it back to value. Drag a point to y=0.68 and release. The editor returns to the caller's y=0.75 visually, but the held state hides that accepted value from the gesture runner, so onChange receives y=0.68. A caller using onChange to persist the edit records a different point from the one shown after release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local gesture state masks accepted controlled points
- confidence: sure

## A synchronous press preview can corrupt a hit gesture's undo and cancel baseline
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:127 (onSvgPointerDown)
- scenario: A layer claims a hit, calls extra.commit to preview a new state, and returns a drag. Its consumer synchronously writes the preview back with flushSync, as a host may do to measure the updated DOM. The claimed-hit path snapshots after the preview, so Escape restores the preview and undo can leave it behind. A click-curve insert follows this same claimed-hit path. The snapshot captured before dispatch already has the pre-press state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: claimed press re-snapshots after publishing input
- confidence: sure

## A key already handled by a child can still edit the curve
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:133 (onSvgKeyDown)
- scenario: A custom anchor's own key handler handles an arrow and calls preventDefault. The event bubbles to the plot, whose dispatcher still runs the top layer before checking the native defaultPrevented flag. The built-in function layer can then nudge that same anchor a second time. Ctrl/Cmd+Z is also acted on by the host after a child prevents its default.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no incoming default-prevented check
- confidence: sure

## RimContour can move the seam past a neighboring anchor
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:135 (seamBounds)
- scenario: At the default seam x=0.25, drag the nearest bevel and spline interior anchors to approximately x=0.249 and x=0.251. Both edits are allowed by their per-layer minimum gaps. The story then calculates a lower seam bound near 0.259 and an upper bound near 0.241. A seam drag chooses the lower bound anyway and puts the spline's first point to the right of its second point, breaking the ordered contour.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seam clearance exceeds available space
- confidence: sure

## The RimContour partition jumps when grabbed off center
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:111 (createPartitionLayer.onPointerDown)
- scenario: Grab near the right edge of the partition grip and move the pointer one pixel right. The seam and both attached endpoints jump by the initial grab offset plus that pixel because the first move sets the seam to the pointer's absolute x. The drag should retain the offset within the grip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initial pointer-to-grip offset discarded
- confidence: sure

## RimContour undo rolls back an unrelated width control change
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:168 (RimContourDemo)
- scenario: Edit the y of an interior bevel anchor, then use the initialB control to move the seam from 0.25 to 0.35. Undo the anchor edit in the plot. The older plot snapshot restores the partition x to 0.25 and its onInput moves both curve endpoints back there, even though the width control still reads 0.35 and its adjustment never entered the undo stack.
- evidence: read
- severity: low
- fix:
- size: design
- cause: seam control bypasses the plot history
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

<!-- done: 8 findings, files read: 12 -->
