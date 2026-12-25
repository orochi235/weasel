## Locking or hiding a node during an opacity scrub leaves it in the write set
- where: packages/editing/src/tools/opacityScrub/scrubPaints.ts:38 (applyLive)
- scenario: Hold O on a painted selection and turn the wheel, then hide one of its nodes through a layer panel before the next turn. Its fill and stroke are still the same references, so rebaseIfRepainted does not refresh the snapshot. The next turn changes the hidden node's paint and still includes it in the readout's base. Locking a node mid-hold also leaves it in the write set.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/opacityScrub/scrubPaints.ts
- size: function
- cause: write set invalidates on paint changes only
- confidence: sure

## Replacing the scene leaves the opacity readout active until input arrives
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:82 (useOpacityScrubTool)
- scenario: Start a hold at 100% then switch documents without releasing O. The returned percent still reads 100 for the new document until a wheel turn or deactivation. The first subsequent wheel turn is routed to the stale session by enabled, then discarded in run instead of falling through.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts
- size: function
- cause: scene change checked only inside the wheel invoker
- confidence: sure

## Separate opacity holds can merge across a tool remount
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:64 (startSession)
- scenario: A host keeps the scene and its undo history above a canvas component. Scrub once, remount the canvas, and scrub again without an intervening edit. Both instances start their count at zero and write opacityScrub:1. The history recorder can fold the second hold into the first, making a single Undo revert both holds.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts
- size: line
- cause: coalescing key counter resets per hook instance
- confidence: sure

## Removing the last eligible paint leaves an empty opacity scrub consuming the wheel
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:89 (useOpacityScrubTool)
- scenario: Start a hold on one filled rectangle, then delete it or remove its fill using another editing surface. The next wheel event rebases to an empty snapshot map. The tool continues consuming wheel turns and reports a changing percentage with no paint to adjust. The empty session should end and let the viewport receive the wheel again.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts
- size: function
- cause: session stays active when rebasing drops every target
- confidence: sure

## Default selection can override the view's layer order when choosing among hits
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:221 (pickHit)
- scenario: Use the default adapter picker with two overlapping root rectangles on distinct layers. The adapter's compareZ or getZIndex reflects scene order, while layerRanks puts those layers in the opposite order for the view. adapterPickEvery returns the hits in view paint order, then topmostOf ranks them again by adapter depth, so pressing the visible rectangle selects the one behind it.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/useSelectTool.ts, packages/editing/src/tools/select/usePickerSelectTool.ts
- size: function
- cause: view paint order discarded by a second depth comparison
- confidence: sure

## Bare-adapter silhouette picks lose world-unit grab slop on shrunken shapes
- where: packages/editing/src/tools/select/adapterPointQuery.ts:33 (adapterPointQuery)
- scenario: Use silhouette picking with pickTolerance 4 on an outlined rectangle whose pose transform scales it by 0.5. Press 3 world units outside its transformed edge. The prefilter maps the press back to 6 local units out but still pads by 4, plus the local stroke outset, and rejects a point that the world-space outline test would accept for a thin stroke.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/adapterPointQuery.ts
- size: function
- cause: world tolerance applied to local coordinates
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

<!-- done: 6 findings, files read: 38 -->
