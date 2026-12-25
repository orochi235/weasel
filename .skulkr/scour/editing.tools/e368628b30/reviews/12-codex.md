## Opacity scrub keeps editing nodes locked or hidden during the hold
- where: packages/editing/src/tools/opacityScrub/scrubPaints.ts:35 (applyLive)
- scenario: Hold O on a painted selection, then lock or hide one of its nodes before the next wheel notch. Since the fill and stroke references did not change, the rebase leaves that node in the snapshots and the next notch submits a data write for it. Locked and hidden nodes should be left alone throughout a hold.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/opacityScrub/scrubPaints.ts
- size: function
- cause: eligibility checked only while capturing snapshots
- confidence: sure

## Replacing the scene leaves the previous opacity readout active
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:88 (useOpacityScrubTool)
- scenario: Keep O held after scrubbing a shape and switch the hook's scene prop. The prior scene's percentage remains visible until a wheel event or key release. The session still enables the wheel action, so the first wheel event is claimed and only clears the obsolete session. The documented end of the hold should happen at scene replacement.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts
- size: function
- cause: scene identity checked only inside wheel invoker
- confidence: sure

## Deleting the final scrub target leaves a wheel session with no paints
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:89 (useOpacityScrubTool)
- scenario: While holding O over a newly inserted selected shape, undo the insertion before turning the wheel. The next nudge rebases to zero snapshots, then retains the session and can show a positive percentage when raising opacity. Subsequent turns keep going to the scrub even though it can write nothing.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/opacityScrub/scrubPaints.ts
- size: function
- cause: empty rebase does not end the session
- confidence: sure

## Fresh tool instances reuse the previous hold's history key
- where: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:64 (startSession)
- scenario: Scrub a node, release O, then remount the tool while keeping the same scene and its history. The first hold on both instances uses opacityScrub:1. With consecutive scrub entries on the same node, history can coalesce them and one undo reverses both holds.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts
- size: line
- cause: per-mount counter used as scene history identity
- confidence: sure

## Rebase can add a newly inserted descendant to an existing opacity hold
- where: packages/editing/src/tools/opacityScrub/scrubPaints.ts:84 (rebaseIfRepainted)
- scenario: Start scrubbing a painted container. Insert a painted child in it mid-hold and change an existing target's fill. The next wheel event rewalks descendants of the painted container and writes to the new child, although the hold's targets were captured at activation. Without the intervening fill edit that same new child is untouched.
- evidence: read
- severity: low
- fix: packages/editing/src/tools/opacityScrub/scrubPaints.ts
- size: function
- cause: rebase expands descendants a second time
- confidence: sure

## Adapter selection can reverse the view's layer order
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:221 (pickHit)
- scenario: Use the default adapter picker with two overlapping leaves on separate layers and supply layerRanks that puts the lower adapter layer on top. The walk sorts the hit list by view rank, then topmostOf picks the adapter's higher compareZ or getZIndex, choosing the leaf visually underneath.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/useSelectTool.ts
- size: function
- cause: adapter z ranking overrides view-ranked hit order
- confidence: sure

## Arrow keys cannot change the count during a centered polygon or star drag
- where: packages/editing/src/tools/polygon/usePolygonTool.tsx:120 (createPolygonTool)
- scenario: Hold Alt to draw from the center, then press ArrowUp or ArrowDown during the drag. The key routes forbid Alt by default and fail to match, although both tools advertise live arrow adjustment and support live wheel adjustment with Alt held.
- evidence: read
- severity: low
- fix: packages/editing/src/tools/star/useStarTool.tsx
- size: line
- cause: count key bindings omit the center modifier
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
