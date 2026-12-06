## A release at the last sampled point ignores a change in modifiers
- where: packages/editing/src/actions/resize/action.ts:69 (createResizeAction)
- scenario: Drag a square without Shift, press Shift, and release without moving the pointer again. If the last resize sample preceded the modifier change, release commits the unlocked rectangle even though its final sample requests an aspect lock. The same coordinate gate leaves constraints reading old modifiers at release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: final frame invalidation compares only coordinates
- confidence: sure

## Parallax resize drops the configured drawn-box source and its options
- where: packages/editing/src/actions/resize/session.ts:116 (captureResize)
- scenario: Resize a stroked rectangle on a canvas with a parallax layer and ink-inclusive bounds. The plane wrapper supplies deps through a prototype and defines its converted view and snap as own properties. Spreading that bag omits inherited drawnBoxes and boundsIncludeStroke, so resize falls back to pose-only bounds while the handle was placed on the ink.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: spreading a prototype-backed dependency bag
- confidence: sure

## A shared selection with one surviving target uses its unrotated box
- where: packages/editing/src/actions/resize/capture.ts:130 (captureBox)
- scenario: Select a rotated frame together with one of its children. shapeSources eliminates the child's write because the frame owns its coordinates, so only one leaf bound remains. The session still treats this as a shared AABB resize, but capture uses the frame's unrotated bounds. Doubling the width of a 100×40 frame turned 90° from its visual left edge applies the horizontal stretch around the unrotated left edge instead, moving the visual edge that should stay fixed.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/session.ts
- size: function
- cause: box selection keyed on surviving leaf count instead of resize frame
- confidence: sure

## A thrown snap teardown leaves the resize preview installed
- where: packages/editing/src/actions/resize/action.ts:86 (createResizeAction)
- scenario: A custom snap session installs a resize preview during a move, then throws from end() on cancellation. The dispatcher catches the error after dropping the handle, but closeRun never executes, so the node keeps drawing with a canceled preview and the resize end callbacks are skipped.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sequential cleanup steps in finally
- confidence: sure

## A thrown run-start callback leaves the snap session open
- where: packages/editing/src/actions/resize/action.ts:53 (createResizeAction)
- scenario: A host starts a snap session that acquires feedback state and its resize policy's onRunStart throws. beginResize has already opened the session and start has acquired a pose hold. No handle is returned, so nothing calls snap.end or drops the hold.
- evidence: read
- severity: low
- fix:
- size: function
- cause: acquisition before an unprotected start callback
- confidence: sure

## Aspect-locked minimum clamping can leave a driven axis below its minimum
- where: packages/editing/src/actions/resize/behaviors/clampMinSize.ts:48 (clampToMinSizeKeepingAspect)
- scenario: Shift-drag a 100×100 box with a 50×50 data minimum while a resize constraint returns a 20×80 box. The dominant scale is 0.8 and already exceeds the computed minimum factor, so the helper returns null and the 20-unit width survives. The final box must meet the data minimum even after a constraint changes one axis.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early exit checks only the dominant scale
- confidence: sure

## Edge aspect locking can flip the axis the handle leaves free
- where: packages/editing/src/actions/resize/frame.ts:191 (nextFrame)
- scenario: Shift-drag the bottom edge of a centered, stroked 100×200 box whose ink adds 10 units on each axis in total, until the height is 5. edgeAspect sets drawn width to 15 × 110 / 210, or about 7.86. Removing the 10 units of ink makes the stored width negative even though the width axis was free and should keep its original orientation.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/aspect.ts
- size: function
- cause: aspect correction requests an ink box narrower than its fixed ink margins
- confidence: sure

## Multi-resize misses rotations carried by a custom pose descriptor
- where: packages/editing/src/actions/resize/frame.ts:58 (leafPose)
- scenario: A host stores a box as {left, top, w, h, angle} and provides getBounds and getRotation. A 90° member's drawn bounds are captured correctly through the descriptor. When a shared selection stretches horizontally, poseFrameOf cannot recognize its raw pose, so remapBounds gets world-axis factors and an ordinary componentwise descriptor grows the member's local width instead of its local height.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/minimum.ts
- size: design
- cause: frame detection bypasses the pose descriptor
- confidence: sure

## A derived group resizes from a different box than its visible handles
- where: packages/editing/src/actions/resize/capture.ts:132 (captureBox)
- scenario: A unionOfChildren group contains a 100×40 leaf turned 90° plus a small upright leaf entirely inside its drawn box. The group pose and handles enclose the visible 40-unit width, but resize takes the union of unturned leaf boxes, which is 100 units wide. Dragging the right edge 40 units applies a 1.4× stretch in place of 2× and moves the supposedly fixed visible left edge.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/session.ts
- size: function
- cause: derived group capture uses unturned member bounds
- confidence: sure

## A lone target can resize in different axes from those used by its descriptor to draw it
- where: packages/editing/src/actions/resize/capture.ts:140 (captureBox)
- scenario: A custom pose descriptor returns a Bounds with rotation from getBounds and omits the optional getRotation method. framedBounds uses that rotation for selection chrome, but captureBox supplies zero to the resize frame. Dragging the local right handle of a 90° box vertically fails to grow its width and the opposite side is never pinned in the drawn frame. A residual transform returned only through getBounds is dropped the same way.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: captures frame metadata from fewer sources than framedBounds
- confidence: sure

## Quantizing the preview can put a node below its data minimum
- where: packages/editing/src/actions/resize/frame.ts:111 (posesInBox)
- scenario: With a nearest-integer size grid, shrink a box whose minimum width is 10.4. Its proposed width stops at 10.4, then quantizedPreview rounds it to 10 and resize commits 10. Width 11 is available on the grid and meets the floor.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/minimum.ts
- size: design
- cause: nearest-grid quantization occurs after the minimum check
- confidence: sure

## Transform Again records the resize requested before output quantization
- where: packages/editing/src/actions/resize/action.ts:77 (createResizeAction)
- scenario: On a unit size grid, drag a width-10 box to a requested width of 10.6. It previews and commits width 11, but the saved scale is 1.06. Transform Again on a width-100 box yields width 106 even though the last landed scale was 1.1 and would yield 110.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts
- size: design
- cause: repeat memory uses the pre-quantization proposal
- confidence: sure

## A rejected frame can still change the bounds passed to the commit constraint
- where: packages/editing/src/actions/resize/frame.ts:196 (nextFrame)
- scenario: After a valid preview, a host constraint returns width Infinity for a later finite pointer sample and the drag releases without another valid move. finiteFrame discards the nonfinite poses, but nextFrame already stored their bounds in gestureCtx.current. The onEnd constraint reads the rejected bounds and can refuse or replace a commit whose last accepted preview is valid.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/resize/action.ts
- size: function
- cause: gesture context updated before finite-frame acceptance
- confidence: sure

## A failed custom resize commit is reported to lifecycle callbacks as successful
- where: packages/editing/src/actions/resize/action.ts:71 (createResizeAction)
- scenario: A custom commit callback throws before storing the resized poses. committed was already set to true because the preview map had entries, so the settling and run-end callbacks receive true and may finalize state for an edit that never landed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: success flag set before the commit callback returns
- confidence: sure

## Constraint bounds bypass a specialized descriptor for rect-shaped stored poses
- where: packages/editing/src/actions/resize/ruleBounds.ts:8 (boundsForRules)
- scenario: A host's node descriptor uses an inset of a rect-shaped pose as the resize bounds. A constraint that holds the left edge at ctx.origin.get(id).x reads the outer pose's x from boundsForRules, while its proposed pose uses the inset's x from captureStarts. It shifts the resize even at zero delta because the constraint's start and proposal use different boxes.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/capture.ts
- size: function
- cause: rect shape check bypasses descriptor-projected bounds
- confidence: sure

## A shared box with a negative extent loses its members' size minimum on that axis
- where: packages/editing/src/actions/resize/minimum.ts:35 (boxMinimum)
- scenario: A resize policy expands a proxy to one flipped leaf with width -100 and minSize.width 40. The shared capture takes the leaf's signed bounds. boxMinimum multiplies the positive 0.4 ratio by -100, so clampToMinSize receives -40 and treats the width floor as disabled. The leaf shrinks to an absolute width of 10.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: minimum ratio converted back using a signed box extent
- confidence: sure

## Files read

packages/editing/src/actions/resize/action.ts
packages/editing/src/actions/resize/aspect.ts
packages/editing/src/actions/resize/behaviors/clampMinSize.ts
packages/editing/src/actions/resize/behaviors/index.ts
packages/editing/src/actions/resize/boxFrame.ts
packages/editing/src/actions/resize/capture.ts
packages/editing/src/actions/resize/commit.ts
packages/editing/src/actions/resize/frame.ts
packages/editing/src/actions/resize/held.ts
packages/editing/src/actions/resize/index.ts
packages/editing/src/actions/resize/minimum.ts
packages/editing/src/actions/resize/replay.ts
packages/editing/src/actions/resize/ruleBounds.ts
packages/editing/src/actions/resize/session.ts
<!-- done: 16 findings, files read: 14 -->
