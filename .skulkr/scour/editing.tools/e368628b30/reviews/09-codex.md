## Opacity scrub keeps editing nodes locked or hidden during a hold
- where: packages/editing/src/tools/opacityScrub/scrubPaints.ts:35 (applyLive)
- scenario: Start scrubbing a painted node, lock or hide it from another editor control while the hold is active, then turn the wheel again. Its paint still changes even though the tool promises to leave locked and hidden nodes alone.
- evidence: read
- severity: medium
- size: function
- cause: eligibility only checked when capturing paints
- confidence: sure

## Swapping scenes leaves the old opacity session active until a wheel event
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:82 (useOpacityScrubTool)
- scenario: Switch documents while the hold displays an opacity percentage. The old readout stays on screen, and the first wheel event on the replacement scene is claimed by the old scrub and discarded instead of falling through to the viewport.
- evidence: read
- severity: medium
- size: function
- cause: scene identity checked only after the wheel action is enabled
- confidence: sure

## A remounted opacity tool can merge two separate holds into one undo entry
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:64 (useOpacityScrubTool)
- scenario: Scrub a node, release, then remount the tool while retaining the scene and its history. Scrub the same node again. Both first holds use opacityScrub:1, so history can coalesce the new edit into the previous hold and undo both at once.
- evidence: read
- severity: medium
- size: line
- cause: coalescing identity restarts with each hook mount
- confidence: sure

## An opacity hold keeps consuming wheel events after every target loses its paint
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:89 (useOpacityScrubTool)
- scenario: Open a hold on the selected painted object, then delete it or clear its fill while the key stays down. Rebasing empties the snapshots, yet the next wheel step publishes a percentage and performs no edit. Further wheel events are still claimed even though the hold has nothing to scrub.
- evidence: read
- severity: medium
- size: function
- cause: empty rebase leaves the session enabled
- confidence: sure

## Opacity scrub skips selected SVG leaves that inherit their fill
- where: packages/editing/src/tools/opacityScrub/scrubbedPaints.ts:13 (paintsOf)
- scenario: Import an SVG with a red fill on a group and a child that inherits it, as exercised by packages/svg/src/groupPaint.test.ts. Select that child alone and hold the scrub key. The visible red fill is treated as absent, so scrolling pans the viewport instead of adjusting the child.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/opacityScrub/scrubPaints.ts
- size: design
- cause: snapshot paint resolution omits inherited paint
- confidence: sure

## The default select picker can pick a lower layer over a visible upper layer
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:221 (createPickerSelectTool)
- scenario: Use the default adapter picker with two overlapping leaves and a view whose layer ranks reverse the adapter's z-order. The walk sorts the hits by the view's layer ranks, then topmostOf reranks them by compareZ or getZIndex. Clicking the overlap selects the leaf underneath the one the view draws on top.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/useSelectTool.ts
- size: function
- cause: default pick results are reranked without the view's paint order
- confidence: sure

## Arrow keys stop adjusting polygon and star counts while drawing from the center
- where: packages/editing/src/tools/polygon/usePolygonTool.tsx:120 (createPolygonTool)
- scenario: Hold Alt while dragging a polygon or star from its center and press ArrowUp or ArrowDown. The count does not change because these bindings match only unmodified keys. The wheel bindings already admit Alt during the same drag.
- evidence: read
- severity: low
- fix: packages/editing/src/tools/star/useStarTool.tsx
- size: line
- cause: count key bindings omit optional Alt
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
