## A throwing snap teardown leaves the resize preview installed
- where: packages/editing/src/actions/resize/action.ts:85 (createResizeAction)
- scenario: A host supplies a snap session whose end hook throws after a resize move. On release or cancellation the hold stays installed and neither constraint settlement nor the resize policy's run-end callback executes. The action should release its scene override and settle even if the snap provider fails.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snap teardown runs before unprotected action cleanup
- confidence: sure

## Resize constraints' proposed pose drops the box's rotation and transform
- where: packages/editing/src/actions/resize/frame.ts:188 (nextFrame)
- scenario: Resize a rectangle rotated by 45 degrees with a constraint that measures the world position of the proposed edge. The pose in ctx.origin carries the rotation, but the pose passed to onMove is built from the unframed box and has no rotation or transform. Later constraints also lose frame fields when the preceding constraint returns a pose.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize frame stored separately and discarded at the constraint boundary
- confidence: likely

## A throwing resize start callback leaves the snap session open
- where: packages/editing/src/actions/resize/action.ts:53 (createResizeAction)
- scenario: A host snap provider acquires resources at begin and the resize policy's onRunStart throws. Start unwinds before returning a handle, so no onEnd can close the snap session or settle the constraints that already started. Aborting startup should release those resources and settle the run.
- evidence: read
- severity: low
- fix:
- size: function
- cause: acquired resize resources have no startup failure cleanup
- confidence: sure

## A failed custom commit is reported as successful
- where: packages/editing/src/actions/resize/action.ts:71 (createResizeAction)
- scenario: A host's replacement commit callback throws before storing the proposed poses, such as when its document has become read-only. The action has already set committed to true, so onSettled and onRunEnd receive true even though the host stored nothing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: success assigned before invoking the commit callback
- confidence: sure

## Shift resize can let constraints put one axis below the node minimum
- where: packages/editing/src/actions/resize/behaviors/clampMinSize.ts:44 (clampToMinSizeKeepingAspect)
- scenario: Shift-resize a 100×100 node with a 50×50 data minimum and a resize constraint that returns 80×10. The minimum helper picks 0.8 as the single scale, sees it exceeds 0.5, and returns no adjustment. The node lands at 80×10 even though the data minimum is a floor under every constraint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: largest scale used to test every axis
- confidence: sure

## Shift resize changes the drawn aspect when a stroked shape reaches its minimum
- where: packages/editing/src/actions/resize/frame.ts:125 (rawPosesInBox)
- scenario: Shift-drag the corner of a 100×50 rectangle with a centered 10-unit stroke and 60-unit minimum pose width far enough to hit the minimum. The drag holds the drawn ratio at 110:60, then the clamp switches to the 100:50 pose ratio and produces a 60×30 pose drawn at 70×40. The minimum should stop the shrink while preserving the drawn aspect the gesture was holding.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/behaviors/clampMinSize.ts
- size: function
- cause: aspect clamp uses a different reference box than the drag
- confidence: sure

## A derived group's rotated children make its resize handle lag behind the pointer
- where: packages/editing/src/actions/resize/capture.ts:132 (captureBox)
- scenario: A selected envelope group contains a 100×20 rectangle turned 90 degrees and a small unturned mark inside both footprints. The chrome uses the 20-unit drawn width, but the group resize uses the 100-unit unturned union. Moving the right edge 20 units scales the drawn width to 24 even though the handle moved to the 40-unit position. The group transform and its snap probes should start at the same drawn bounds as the handles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group capture unions unturned member boxes
- confidence: sure

## A stroked resize overshoots the cursor when the dragged edge flips
- where: packages/editing/src/actions/resize/frame.ts:189 (nextFrame)
- scenario: Grab the right edge of a 100-unit rectangle at x=105 with a centered 10-unit stroke. Drag it past its left edge to x=-30. The pose becomes x=0 with width -35 and the dragged ink edge lands at -40. The resize should place the dragged ink edge at -30, which is also where the snap session measures the handle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pose moved before ink outset swaps sides on flip
- confidence: sure

## Parallax resize loses inherited options when constructing drawn boxes
- where: packages/editing/src/actions/resize/session.ts:116 (captureResize)
- scenario: On a canvas with parallax and with boundsIncludeStroke disabled, resize a stroked node. The plane-wrapped dependency bag inherits boundsIncludeStroke and poseDescriptor. Spreading it into drawnBoxes drops both, so the resize reads ink even though the canvas opted out and loses any custom descriptor used by the drawn-box provider.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: own-property spread of prototype-backed action dependencies
- confidence: sure

## Resize end constraints read the unsnapped pose on an output grid
- where: packages/editing/src/actions/resize/frame.ts:195 (nextFrame)
- scenario: A scene rounds widths to a 10-unit grid and a resize proposes width 54. The preview and normal commit use width 50, but a constraint deciding whether to allow the commit from ctx.current sees 54. It should see the pose the gesture is actually previewing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: constraint current state comes from the pre-quantization box
- confidence: sure

## Where the last release sample fails, resize skips the constraints' end and cancel hooks
- where: packages/editing/src/actions/resize/action.ts:69 (createResizeAction)
- scenario: A resize constraint starts a timer and clears it from onEnd or onCancel. A pointerup past the last move triggers an extra move sample, and a snap provider or another constraint throws from that sample. Settlement runs, but neither of the timer's cleanup hooks does, leaving it live after the action closes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release sampling can throw before either terminal behavior hook
- confidence: sure

## A resize handle cannot reopen a rectangle it collapsed to zero width
- where: packages/editing/src/actions/resize/frame.ts:61 (leafPose)
- scenario: Drag one edge of a rectangle exactly onto its opposite edge and release, then use its horizontal resize handle to pull it back out. The new proposed width is positive, but the stock rect remap multiplies the original zero width by the scale and the preview stays flat. A lone rectangle should be able to grow from its collapsed extent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affine scaling cannot recover a collapsed source extent
- confidence: sure

## A flipped only child loses its minimum when resized through its group
- where: packages/editing/src/actions/resize/minimum.ts:35 (boxMinimum)
- scenario: After deleting the other children of a derived envelope group, its remaining child has width -100 and minimum width 48. Resizing the selected group uses the only child's signed width as the shared box width. The minimum ratio is 0.48, but the result is -48 and the clamp ignores it. The child can shrink below 48, unlike when it is resized directly.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: signed shared extent multiplied into a minimum size
- confidence: sure

## Resizing multiple custom poses can call their rotation reader with a plain rectangle
- where: packages/editing/src/actions/resize/capture.ts:140 (captureBox)
- scenario: A host uses a custom pose with rotation stored at pose.geometry.angle and supplies getRotation accordingly. Both nodes are measured successfully, but selecting both and dragging a handle calls getRotation on their synthetic union rectangle, which has no geometry field. The shared AABB already determines the frame and has no rotation to read from a node descriptor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shared rectangle passed to a node-pose descriptor
- confidence: sure

## Constraint origin and current can disagree with the descriptor's bounds
- where: packages/editing/src/actions/resize/ruleBounds.ts:8 (boundsForRules)
- scenario: A host uses rect-shaped poses with a padding field and a descriptor whose getBounds adds that padding to the stored width. Resize movement uses the descriptor's padded bounds, while a constraint reading ctx.origin or ctx.current gets the smaller raw width. A relative-size constraint consequently compares boxes measured in different ways.
- evidence: read
- severity: low
- fix:
- size: function
- cause: structural rect check bypasses the selected pose descriptor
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
<!-- done: 15 findings, files read: 14 -->
