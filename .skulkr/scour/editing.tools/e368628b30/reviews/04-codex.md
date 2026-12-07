## Polygon and star API docs give the wrong drag origin
- where: packages/editing/src/tools/polygon/usePolygonTool.tsx:39 (createPolygonTool)
- scenario: Follow the documented unmodified press-and-drag to put a polygon's center at the press point. The press anchors the drag box instead. The star documentation makes the same promise for the same binding setup. In both cases Alt is required for a center drag.
- evidence: read
- severity: low
- fix: packages/editing/src/tools/star/useStarTool.tsx
- size: line
- cause: stale drag origin documentation
- confidence: sure

## Bare-adapter silhouette picking rejects visible stroke outside the pose box
- where: packages/editing/src/tools/select/adapterPointQuery.ts:29 (adapterPointQuery)
- scenario: With silhouette picking and the default zero tolerance, click two units outside the straight edge of a rectangle with a centered 10-unit stroke. The click lands on painted ink but the pose-box filter rejects it before shapeCoversPoint can test the five-unit stroke outset. The same hole occurs on either side of a straight derived connector.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: broad phase omits stroke outset
- confidence: sure

## The custom picker promises order independence but can select the lower overlapping node
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:20 (UseSelectToolOptions.pickEvery)
- scenario: Supply the hits for two overlapping root nodes in top-first order and use an adapter without compareZ or getZIndex, as permitted by SelectAdapter. The tool hands the array to topmostOf, which chooses the last id and selects the lower node. Reversing the supplied hits reverses the result even though the option says order does not matter.
- evidence: read
- severity: low
- fix:
- size: line
- cause: undocumented order-dependent fallback
- confidence: sure

## The eyedropper forwards a cross-realm Promise as the picked color
- where: packages/editing/src/tools/eyedropper/useEyedropperTool.ts:90 (useEyedropperTool)
- scenario: A same-origin iframe implements the host's colorAt callback and returns its own Promise resolving to a hex string. That Promise fails instanceof against the tool's realm. The tool calls onPick immediately with the Promise object instead of delivering its resolved string.
- evidence: read
- severity: low
- fix:
- size: line
- cause: realm-sensitive Promise detection
- confidence: sure

## The bare-adapter point query clips rotated shapes to their unrotated boxes
- where: packages/editing/src/tools/select/adapterPointQuery.ts:27 (adapterPointQuery)
- scenario: Use silhouette picking with a rectangle at (0, 0), 100 units wide and 20 high, rotated 90 degrees about its center. A click at (50, 45) is inside the painted rectangle but outside the raw pose's y range of 0–20, so the prefilter rejects it. The AABB mode also uses the old box and can select the shape where its rotated AABB has no coverage.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: prefilter uses raw pose bounds
- confidence: sure

## Ambient move and clone can act on a different object from the one dragged
- where: packages/editing/src/tools/select/selectionContributions.ts:105 (selectionMoveBindings)
- scenario: Select A, switch to a click-only tool such as the eyedropper, and drag unselected B with the move contribution mounted. The ambient unselected-body binding wins because the active tool leaves drag unclaimed. There was no select.pick on pointerdown, so move reads the existing operands and moves A. Alt-drag with no competing hotkey can likewise clone A through the unselected-body clone route.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ambient bindings assume select-tool press handling
- confidence: sure

## Shift-wheel rotation is swallowed when the wheel reports horizontal delta
- where: packages/editing/src/tools/polygon/usePolygonTool.tsx:105 (createPolygonTool)
- scenario: During a polygon or star drag, Shift-scroll on a macOS wheel that reports the shifted input as deltaX with deltaY zero. The binding claims the wheel and calls insert.rotate, which reads only deltaY and performs no rotation.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/rotateAction.ts
- size: line
- cause: shifted wheel axis ignored
- confidence: sure

## A pending eyedropper sample can call the consumer after unmount
- where: packages/editing/src/tools/eyedropper/useEyedropperTool.ts:89 (useEyedropperTool)
- scenario: Click while an asynchronous colorAt is installed, then close the canvas or remove the tool before the read resolves. The ticket remains current and the callback ref retains the last committed callback, so resolution calls into the torn-down consumer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending sample ticket survives unmount
- confidence: sure

## Camera motion during a click shifts the eyedropper's sample point
- where: packages/editing/src/tools/eyedropper/useEyedropperTool.ts:88 (useEyedropperTool)
- scenario: Press at canvas pixel (50, 50) while the view is animating at scale 1. If the camera origin moves by 10 world units on x before release, the unchanged pointer still produces a click, but the stored press-world point projects to pixel (40, 50) through the release-time view. The pixel sample comes from there instead of the press pixel.
- evidence: read
- severity: medium
- fix: packages/gestures/src/recognizer/pressFacts.ts, packages/routing/src/interactions/dispatcher/inputFacts.ts
- size: design
- cause: press coordinates reprojected through release-time view
- confidence: sure

## Group entry can miss the group the double-click pressed
- where: packages/editing/src/tools/select/groupEntry.ts:29 (createGroupEntryContribution)
- scenario: Double-click just inside a group's edge, releasing the second click one pixel outside it. The recognizer still emits a double-click with the group's press-time body classification, so the contribution's target matches. The action looks up the release-time world point, gets no group, and declines. The group the press picked should enter.
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/pressFacts.ts, packages/routing/src/interactions/dispatcher/inputFacts.ts, packages/editing/src/actions/group/enterGroup.ts
- size: design
- cause: press-time target paired with release-time point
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

<!-- done: 10 findings, files read: 34 -->
