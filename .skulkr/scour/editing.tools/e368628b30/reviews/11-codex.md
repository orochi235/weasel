## Opacity scrub keeps changing nodes locked or hidden during the hold
- where: packages/editing/src/tools/opacityScrub/scrubPaints.ts:34 (applyLive)
- scenario: Hold O on a painted node, scroll once, then lock or hide the node through the layer panel without modifying its paint. The next wheel turn writes the node's paint again. The tool promises to leave locked and hidden nodes alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eligibility is checked at capture and only rechecked after paint changes
- confidence: sure

## Switching scenes during an opacity hold consumes the new scene's first wheel turn
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:82 (nudge.enabled)
- scenario: Hold O on a painted selection and replace the scene while the key remains held. The readout retains the old scene's percentage. The first wheel event after the swap is claimed by the stale session and only clears it, even though the hold is documented to end at the scene change and should release the wheel to the viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene replacement is detected only inside the wheel invoker
- confidence: sure

## Opacity scrub keeps claiming the wheel after its last paint disappears
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:89 (nudge)
- scenario: Hold O over a single painted node, then delete that node or remove its last paint before releasing O. The next wheel turn rebases onto an empty snapshot and still adjusts the percentage. Subsequent turns keep changing the readout and never reach the viewport, even though nothing remains paintable.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/opacityScrub/scrubPaints.ts
- size: function
- cause: rebasing to zero snapshots leaves the session enabled
- confidence: sure

## The bare-adapter picker misses mirrored rectangles
- where: packages/editing/src/tools/select/adapterPointQuery.ts:34 (adapterPointQuery)
- scenario: Use the default adapter picker with a rectangle whose pose is x=100, y=0, width=-100, height=50, as exercised by the flipped-shape painter tests. The rectangle paints across x=0–100, but a press at (50,25) fails the AABB test at zero tolerance because it uses x=100 as the lower edge and x=0 as the upper edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: signed pose dimensions are used as ordered bounds
- confidence: sure

## Default select picking can undo the view's layer ordering
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:221 (pickHit)
- scenario: Use the default adapter walk with overlapping rectangles on layers A and B, with adapter compareZ ranking B above A and layerRanks placing A above B in the current view. The walk returns B then A, but the subsequent compareZ pass picks B. Clicking the visible front rectangle should select A.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/useSelectTool.ts
- size: function
- cause: the final ranking discards the view order of the default walk
- confidence: sure

## A short trackpad scroll maxes out polygon sides and star points
- where: packages/editing/src/tools/shared/countOption.ts:14 (stepCountOption)
- scenario: While dragging a six-sided polygon, a trackpad burst of thirty same-direction 2px wheel events increases the count to 32. The discrete adjustment treats every tiny delivered sample as an independent notch, so the result varies with event frequency for the same travel. The routing wheel-step helper groups such a burst into two steps.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/polygon/usePolygonTool.tsx, packages/editing/src/tools/star/useStarTool.tsx
- size: function
- cause: count adjustments use the sign of each wheel event without accumulating travel
- confidence: sure

## Separate opacity holds can merge into a single undo after remount
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:64 (startSession)
- scenario: Scrub opacity once, release O, then remount the tool while keeping the scene and its history. Scrub again without an intervening history edit. The new hook starts its counter at zero, so both first holds use opacityScrub:1. The history recorder can fold the second hold into the first, so one undo reverts both adjustments.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the coalescing key counter resets when the hook remounts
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
<!-- done: 7 findings, files read: 38 -->
