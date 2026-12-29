## A pose run calls its producer after cancellation during a scene swap
- where: packages/core/src/domains/poseRun/usePoseRun.ts:181 (tick)
- scenario: Replace the scene during a running preview. On the next frame, dropping the old scene's hold synchronously notifies override subscribers. A subscriber cancels the run as the old preview disappears. The outer tick still takes a hold on the new scene and invokes step before checking the current run, so a producer can advance its simulation or throw after cancel has returned.
- evidence: read
- severity: low
- size: function
- cause: run identity checked after producer invocation
- confidence: sure

## Presentation gets stuck when two pages fit to the same camera
- where: packages/core/src/domains/presentation/presentationStep.ts:71 (pageShown)
- scenario: A host supplies three pages, the first two at the same extent, using the documented custom page list. This also occurs with equal-sized pages laid out with a negative gap equal to their width. Advance from the first page. The step reports the second page, but the camera is identical, so the next step again starts from the first exact fit and reports the second indefinitely. The next press after reaching the second should reach the third.
- evidence: read
- severity: medium
- size: design
- cause: camera equality loses the identity of the destination
- confidence: sure

## Entered operand outlines ignore the outer consuming node's child clip
- where: packages/core/src/domains/selection/enteredOperands.ts:42 (enteredOperandOutlines)
- scenario: Enter a boolean group with a clipFromPose covering only the left half of its extent and an operand crossing that clip. The walk starts with no clip and draws the full operand. The same walk cuts an operand to its holding group's clip if the clip is one level deeper, even though the outer group's child clip also constrains its members.
- evidence: read
- severity: medium
- size: line
- cause: traversal starts without the top node's clip
- confidence: sure

## Entered-group scope misses membership changes within the same session
- where: packages/core/src/domains/selection/enteredGroupScope.ts:38 (createEnteredGroupScope)
- scenario: Enter group G and move a root node under G with a scene reparent operation. The node goes from dimmed and unreachable to lit and interactive, but the entered ID is still G. The scope neither bumps its version nor emits to subscribers, so clients caching scope answers by the NodeScope version retain the old answer.
- evidence: read
- severity: medium
- size: function
- cause: invalidation observes the entered ID alone
- confidence: sure

## A marker drag jumps a replacement source to the old source's camera
- where: packages/core/src/domains/viewports/viewMarker.ts:170 (grabViewMarker)
- scenario: Press a marker for pane A showing x=0. While the pointer is down, change the same marker's source to pane B showing x=500. A small subsequent move uses B's writer with the panned aim captured from A, snapping B near x=0 and potentially copying A's zoom or axis flips. The documented continuation through the replacement source should pan B from its own aim.
- evidence: read
- severity: medium
- size: function
- cause: writer refreshed independently of the drag baseline
- confidence: sure

## Markers can steal presses across most of a round or clipped viewport
- where: packages/core/src/domains/viewports/viewMarker.ts:158 (grabViewMarker)
- scenario: An inset is 100 by 100 but clipped by its parent to the leftmost 40 px. A marker spanning that visible strip covers the entire visible frame. Its coverage is measured as 40% against the unclipped rectangle, so a press in the center of the visible frame starts the marker drag. The documented rim-only rule should leave that press to the viewport. The same mismatch occurs for round viewports with a marker covering over three quarters of the ellipse.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/viewMarkers.ts, packages/core/src/domains/viewports/aim.ts
- size: design
- cause: coverage calculation lacks the visible frame geometry
- confidence: sure

## Marker dragging ignores the pointer's release position
- where: packages/core/src/domains/viewports/viewMarkerDrag.ts:35 (createViewMarkerDragAction)
- scenario: Drag a view marker through a delivered pointermove and release at a different position without an intervening pointermove, as with coalesced input. The dispatcher delivers the release to onEnd. The action only writes in onMove, so the source stops at the previous point even though the release carries its final drag coordinate.
- evidence: read
- severity: low
- size: function
- cause: no commit-time movement handler
- confidence: sure

## A pose run can cover a preview acquired during its frame producer
- where: packages/core/src/domains/poseRun/usePoseRun.ts:182 (tick)
- scenario: A host's step synchronously hands a node to a second preview writer, publishing that writer's pose through scene.overrides.hold(), then yields its current frame, which still includes the node. The run took its pinned snapshot before calling step. Its subsequent hold.set installs a new top ply over the second writer, even though that writer now owns the node. The run should leave the second preview visible.
- evidence: read
- severity: low
- size: function
- cause: ownership snapshot reused after caller code runs
- confidence: sure

## A custom presentation page provider can read deps the action never supplies
- where: packages/core/src/domains/presentation/presentationContribution.ts:22 (PresentationOptions)
- scenario: A host implements pages as a callback that filters its placed pages using deps.selection. ActionDeps exposes selection and the callback typechecks. Routing builds the bag from the fixed view and scene requirements, so the read throws in development and yields undefined in production even when the selection dep is registered on the canvas.
- evidence: read
- severity: low
- size: design
- cause: page provider takes the full dependency type with a fixed runtime subset
- confidence: sure

## Files read

packages/core/src/domains/pathEffects/hiddenSources.ts
packages/core/src/domains/pathEffects/index.ts
packages/core/src/domains/pathEffects/readSource.ts
packages/core/src/domains/pathEffects/useEffectSourcesLayer.ts
packages/core/src/domains/poseRun/index.ts
packages/core/src/domains/poseRun/usePoseRun.ts
packages/core/src/domains/presentation/index.ts
packages/core/src/domains/presentation/presentationContribution.ts
packages/core/src/domains/presentation/presentationStep.ts
packages/core/src/domains/selection/enteredGroupFrame.ts
packages/core/src/domains/selection/enteredGroupScope.ts
packages/core/src/domains/selection/enteredOperands.ts
packages/core/src/domains/viewports/aim.ts
packages/core/src/domains/viewports/index.ts
packages/core/src/domains/viewports/viewMarker.ts
packages/core/src/domains/viewports/viewMarkerDrag.ts
packages/core/src/domains/viewports/viewResolver.ts
packages/core/src/domains/viewports/viewportLayer.ts
packages/core/src/domains/viewports/viewportLayer.typetest.ts

<!-- done: 9 findings, files read: 19 -->
