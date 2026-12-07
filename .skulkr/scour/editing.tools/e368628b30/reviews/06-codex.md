## The polygon tool documents a different drag origin from the one it uses
- where: packages/editing/src/tools/polygon/usePolygonTool.tsx:39 (createPolygonTool)
- scenario: Start an unmodified polygon drag at the intended center as the API comment directs → the press anchors the bounds at a corner. Alt is required to draw from the center.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale drag-origin documentation
- confidence: sure

## The eyedropper delivers a Promise as the picked color when the sampler comes from another realm
- where: packages/editing/src/tools/eyedropper/useEyedropperTool.ts:90 (useEyedropperTool)
- scenario: A host supplies a colorAt dep defined in a same-origin iframe that asynchronously returns a hex string → its Promise fails the current realm's instanceof check and reaches onPick as the color object. The callback should receive the resolved string.
- evidence: read
- severity: low
- fix:
- size: line
- cause: realm-sensitive Promise detection
- confidence: sure

## Silhouette selection cannot grab the visible part of a stroke outside its pose box
- where: packages/editing/src/tools/select/adapterPointQuery.ts:29 (adapterPointQuery)
- scenario: With the bare-adapter picker in silhouette mode, draw a rectangle at x=0 with a centered 10-unit stroke and pick at x=-3 halfway down the edge with the default tolerance of 0 → the pose-box prefilter rejects the point before shapeCoversPoint can recognize the visible stroke. Explicit tolerance expands the prefilter by only that tolerance, so the same cutoff also loses part of the stroke-plus-slop region.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: prefilter ignores stroke reach
- confidence: sure

## Ambient body drags can transform the selection from a different object
- where: packages/editing/src/tools/select/selectionContributions.ts:103 (selectionMoveBindings)
- scenario: Select A, then activate a custom tool that leaves body drags unclaimed and performs no selection on pointerdown. Drag unselected B → the ambient unselected-body route moves A. Alt-drag on B takes the equivalent clone route at line 72 and copies A. These first-touch routes rely on select.pick changing the operands, but are installed under tools that do not run it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ambient routes assume an active select-tool press
- confidence: sure

## A custom picker can select different objects from the same hits in a different order
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:20 (createPickerSelectTool)
- scenario: With overlapping root rectangles A and B on a bare adapter without getZIndex or compareZ, return [A, B] then [B, A] from pickEvery → the chosen rectangle changes. The API tells callers the order does not matter, but topmostOf uses the last hit in this case.
- evidence: read
- severity: low
- fix:
- size: line
- cause: undocumented paint-order fallback
- confidence: sure

## The eyedropper can deliver a pending pick after its owner unmounts
- where: packages/editing/src/tools/eyedropper/useEyedropperTool.ts:68 (useEyedropperTool)
- scenario: Start an asynchronous pixel sample with an onPick that writes to a shared style store, then unmount the canvas before the sample resolves → the old canvas still writes the sampled color. The ticket is invalidated by a newer press but never dropped on unmount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: async request has no unmount cleanup
- confidence: sure

## The star tool documents a different drag origin from the one it uses
- where: packages/editing/src/tools/star/useStarTool.tsx:42 (createStarTool)
- scenario: Start an unmodified star drag at the intended center as the API comment directs → the press anchors the bounds at a corner. Alt is required to draw from the center.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale drag-origin documentation
- confidence: sure

## The adapter silhouette picker rejects visible parts of rotated shapes
- where: packages/editing/src/tools/select/adapterPointQuery.ts:27 (adapterPointQuery)
- scenario: Rotate a 100×20 rectangle 90 degrees and click near one of its visible ends with leafPicking set to silhouette → the end lies outside the raw 100×20 pose rectangle, so the picker rejects it before testing the rotated silhouette.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: prefilter reads untransformed pose bounds
- confidence: sure

## An overridden select picker is bypassed when the dispatcher classifies the point as empty
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:170 (SELECT_TOOL_BINDINGS)
- scenario: Supply SceneCanvas.selectTool.pickBest to return a nearby node within a larger custom click radius than the canvas geometry picker. A press inside only the custom radius is classified empty by the geometry picker, so select.pick never consults the override. An unmodified click there can clear the selection instead.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/usePickerSelectTool.ts, packages/core/src/canvas/SceneCanvas/useScenePicking.ts
- size: design
- cause: gesture routing and the selection update use different pickers
- confidence: sure

## Holding Shift before dragging a selected member moves the other selected objects
- where: packages/editing/src/tools/select/selectPick.ts:59 (createSelectPickAction)
- scenario: On a canvas where Shift toggles selection, select A and B. Hold Shift before pressing A to start an axis-constrained move → the pointerdown toggles A out, then the move route matched on the press's selected-body classification moves B. A selection toggle belongs to the click if this press becomes one. A constrained move should retain the operands the press was on.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/selectPick.ts, packages/editing/src/tools/select/collapseDeferred.ts
- size: design
- cause: eager modifier-click update runs before drag classification
- confidence: sure

## Polygon and star wheel adjustments stop matching during a center-origin drag
- where: packages/editing/src/tools/polygon/usePolygonTool.tsx:99 (createPolygonTool)
- scenario: Hold Alt to draw a polygon from the center, then scroll without releasing Alt → the engaged wheel binding requires an unmodified wheel event, so the side count stays fixed. Alt+Shift+wheel similarly misses the rotation route. The star has the same binding gap.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/star/useStarTool.tsx
- size: line
- cause: wheel modifier specs exclude the live center modifier
- confidence: sure

## The lasso tool points readers to a removed action path
- where: packages/editing/src/tools/lasso/useLassoTool.ts:43 (createLassoTool)
- scenario: Follow the API comment's source path to inspect what lassoSelect does → that path does not exist in the frozen tree. The bound action is in packages/editing/src/actions/lassoSelect/action.ts.
- evidence: read
- severity: low
- fix:
- size: line
- cause: source reference predates the package move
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

<!-- done: 12 findings, files read: 34 -->
