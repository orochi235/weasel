## Swapping scenes during an opacity hold leaves the old readout active until the wheel turns
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:88 (useOpacityScrubTool)
- scenario: Hold O over a painted selection, then replace the scene while continuing to hold O. The old percentage remains visible and the old session still enables the scrub binding. The next wheel turn reaches the stale session and is discarded. Replacing the scene should end the hold and allow that wheel turn to reach the viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene identity checked only in the wheel invoker
- confidence: sure

## Independent opacity holds can merge into one undo entry
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:64 (startSession)
- scenario: Scrub a scene, release O, then remount the tool while keeping the same scene and scrub again. Both hooks' first holds use opacityScrub:1, so the adjacent history entries coalesce and one undo reverses both holds. Each hold should have its own undo entry.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: history coalescing identifiers repeat across hook instances
- confidence: sure

## A node hidden during an opacity hold remains in the scrub
- where: packages/editing/src/tools/opacityScrub/scrubPaints.ts:79 (rebaseIfRepainted)
- scenario: Start a hold on two painted nodes and hide the brighter node using scene.setHidden before the next turn. Its paint references stay unchanged, so it stays in the baseline and the next wheel turn still writes its paints. Hidden nodes should be skipped and the readout should reflect the remaining eligible paints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eligibility checked only when capturing paint snapshots
- confidence: sure

## A late eyedropper sample reaches a callback the host has replaced
- where: packages/editing/src/tools/eyedropper/useEyedropperTool.ts:97 (useEyedropperTool)
- scenario: Click a host with asynchronous colorAt, then switch the inspector from fill to stroke while the sample is pending. The hook stays mounted and onPick changes. When the sample resolves, the old callback still edits the previous target, despite the documented guard against a retargeted callback.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: async completion checks press generation but omits callback identity
- confidence: sure

## The default select picker can choose a node below the top painted layer
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:221 (pickHit)
- scenario: In useSelectTool, provide layerRanks for a view that paints two overlapping root layers in reverse adapter order. The default pickEvery returns the view's top layer last, but pickHit asks the adapter's compareZ again and chooses the node from the layer drawn underneath. A plain click and a deep click should both respect the view's paint order.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/useSelectTool.ts
- size: function
- cause: adapter z order overrides view-specific hit order
- confidence: sure

## The bare adapter picker misses visible screen-width strokes when zoomed out
- where: packages/editing/src/tools/select/adapterPointQuery.ts:33 (adapterPointQuery)
- scenario: Use silhouette picking with getView at 0.25 zoom and a line with a four-screen-pixel stroke. A pointer one screen pixel from the centerline is four world units away. The broad test treats the two-pixel outset as two world units, rejecting the pointer before silhouette refinement can test the visible stroke.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/useSelectTool.ts
- size: function
- cause: view scale omitted from screen-space stroke picking
- confidence: sure

## Group hit testing ignores the pose frame
- where: packages/editing/src/tools/select/adapterPointQuery.ts:47 (adapterPointQuery)
- scenario: Use the bare adapter picker with a fixed-pose group translated via its pose transform. Press the visibly transformed group's blank interior where no child covers the point. The group check compares the world point with the original untransformed box and misses. A press on the old box can also hit an unclipped group that has moved away.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the group branch bypasses the pose inverse used for leaves
- confidence: sure

## Turning the opacity wheel past its limit records a paint edit
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:95 (useOpacityScrubTool)
- scenario: Start a hold on an opaque fill and turn the wheel toward higher opacity. Clamping preserves the target at 100 percent, but applyLive still constructs a new paint with explicit opacity 1 and records a setData op. Undo then encounters an entry even though the scrub changed no visible opacity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchanged clamped target still writes paint
- confidence: sure

## Files read
packages/editing/src/tools/ellipse/index.ts
packages/editing/src/tools/ellipse/useEllipseTool.tsx
packages/editing/src/tools/eyedropper/index.ts
packages/editing/src/tools/eyedropper/useEyedropperTool.ts
packages/editing/src/tools/image/index.ts
packages/editing/src/tools/image/useImageTool.tsx
packages/editing/src/tools/lasso/index.ts
packages/editing/src/tools/lasso/useLassoTool.ts
packages/editing/src/tools/line/index.ts
packages/editing/src/tools/line/useLineTool.tsx
packages/editing/src/tools/opacityScrub/index.ts
packages/editing/src/tools/opacityScrub/scrubPaints.ts
packages/editing/src/tools/opacityScrub/scrubbedPaints.ts
packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts
packages/editing/src/tools/polygon/index.ts
packages/editing/src/tools/polygon/usePolygonTool.tsx
packages/editing/src/tools/rect/index.ts
packages/editing/src/tools/rect/useRectTool.ts
packages/editing/src/tools/select/adapterPointQuery.ts
packages/editing/src/tools/select/collapseDeferred.ts
packages/editing/src/tools/select/extendPressLocked.ts
packages/editing/src/tools/select/groupEntry.ts
packages/editing/src/tools/select/index.ts
packages/editing/src/tools/select/pressDecision.ts
packages/editing/src/tools/select/selectDeep.ts
packages/editing/src/tools/select/selectPick.ts
packages/editing/src/tools/select/selectionContributions.ts
packages/editing/src/tools/select/testing/rectListAdapter.ts
packages/editing/src/tools/select/usePickerSelectTool.ts
packages/editing/src/tools/select/useSelectTool.ts
packages/editing/src/tools/shared/countOption.ts
packages/editing/src/tools/shared/insertToolOptions.ts
packages/editing/src/tools/shared/pointerFollower.ts
packages/editing/src/tools/shared/styleOptions.ts
packages/editing/src/tools/star/index.ts
packages/editing/src/tools/star/useStarTool.tsx
packages/editing/src/tools/toolOptions.ts
packages/editing/src/tools/toolSets.ts

<!-- done: 8 findings, files read: 38 -->
