## Polygon and star tool docs describe the wrong drag anchor
- where: packages/editing/src/tools/polygon/usePolygonTool.tsx:39 (createPolygonTool)
- scenario: Follow the docs and press at the intended center before dragging out a polygon or star with no modifiers. The press anchors the corner instead. Center anchoring requires Alt, as both tools’ binding comments explain.
- evidence: read
- severity: low
- fix: packages/editing/src/tools/star/useStarTool.tsx
- size: line
- cause: stale public tool documentation
- confidence: sure

## Polygon and star wheel adjustments fail while drawing from the center
- where: packages/editing/src/tools/polygon/usePolygonTool.tsx:96 (createPolygonTool)
- scenario: Hold Alt to draw from the center, keep holding it, and scroll during the drag. The side or point count stays unchanged. Alt+Shift+wheel also misses the rotation binding. The drag accepts live Alt, but count matches only unmodified wheel and rotation matches only Shift-wheel.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/star/useStarTool.tsx
- size: line
- cause: wheel bindings omit the center-draw modifier
- confidence: sure

## Eyedropper samples the wrong screen position when the camera moves before release
- where: packages/editing/src/tools/eyedropper/useEyedropperTool.ts:41 (screenOf)
- scenario: Press over a red stripe while a view animation is running and release without moving the pointer after the camera pans. The recognizer records the press in the old view's world coordinates. The tool projects that point through the new view and samples at a different canvas pixel. The documented press screen position should stay fixed across the camera change.
- evidence: read
- severity: medium
- fix: packages/gestures/src/recognizer/pressFacts.ts, packages/routing/src/interactions/dispatcher/inputFacts.ts
- size: design
- cause: press coordinates are reprojected through the release camera
- confidence: sure

## Pending eyedropper picks can call a callback after the tool has unmounted
- where: packages/editing/src/tools/eyedropper/useEyedropperTool.ts:89 (useEyedropperTool)
- scenario: Click with an asynchronous colorAt dep, unmount the tool's component while the promise is pending, then resolve it to a color. The old callback still fires and can write a palette or other external state after teardown. Only a later pick invalidates the pending callback.
- evidence: read
- severity: medium
- size: function
- cause: press generation survives unmount
- confidence: sure

## Bare-adapter silhouette picks miss visible parts of rotated shapes
- where: packages/editing/src/tools/select/adapterPointQuery.ts:27 (adapterPointQuery)
- scenario: Use silhouette picking with the default pose descriptor and a 100×20 rectangle rotated 90 degrees about its center. Click in the painted end, 35 units vertically from the center. The raw pose box rejects the point before the silhouette test, even though it is inside the visible rectangle.
- evidence: read
- severity: medium
- size: line
- cause: prefilter uses untransformed pose bounds
- confidence: sure

## Bare-adapter silhouette picks reject the outside half of a stroke
- where: packages/editing/src/tools/select/adapterPointQuery.ts:29 (adapterPointQuery)
- scenario: Use silhouette picking with pickTolerance 2 on a 20-unit outlined rectangle. Click 6 units outside an edge, inside the visible stroke. The prefilter rejects the click even though shapeCoversPoint would accept it within the stroke half-width plus the grab tolerance.
- evidence: read
- severity: medium
- size: function
- cause: prefilter accounts for tolerance but omits stroke reach
- confidence: sure

## Bare-adapter range selection ignores parallax
- where: packages/editing/src/tools/select/useSelectTool.ts:40 (adapterBetween)
- scenario: Supply getView and a parallax layer to useSelectTool. Range-select between two ordinary-layer nodes with a third node visibly between them because of its parallax offset. Both endpoints pick at their painted positions, but the third node is skipped when its unprojected center falls outside the endpoint box. The reverse arrangement can select a node visibly outside that box.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/centersBetween.ts
- size: function
- cause: point picking carries layer planes but the range walk does not
- confidence: sure

## Custom select picker order changes the selected node despite the documented contract
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:20 (createPickerSelectTool)
- scenario: Supply pickEvery for two overlapping root nodes with a bare adapter that exposes neither compareZ nor getZIndex. Returning the same two ids in reverse order changes which one is clicked because topmostOf falls back to the last id. The option says order does not matter, so callers can supply a topmost-first list and select the obscured node.
- evidence: read
- severity: low
- size: line
- cause: picker docs omit the ordering fallback
- confidence: sure

## The select tool omits all its bindings from declarative reflection
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:268 (createPickerSelectTool)
- scenario: Inspect a standard select tool's Tool.def for its press, click, and marquee bindings, as with the other built-in tools. Tool.def has none, although the bindings run at runtime. They are attached to the result after defineTool captures the authored definition.
- evidence: read
- severity: low
- size: line
- cause: bindings added after tool definition
- confidence: sure

## Dragging an unselected body can move or clone a different object
- where: packages/editing/src/tools/select/selectionContributions.ts:72 (selectionMoveBindings)
- scenario: Keep rectangle A selected, activate the lasso, and Alt-drag unselected rectangle B. The lasso accepts only plain or Shift drags. The ambient unselected-body clone binding takes the drag, but no select-tool pointerDown ran and clone reads operands A, so it duplicates A while the user drags B. The plain unselected-body move binding has the same dependency on a select press and can move A under a tool with no competing drag.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/usePickerSelectTool.ts
- size: function
- cause: ambient unselected-body routes assume the select tool classified the press
- confidence: sure

## Custom select hosts without a body classifier lose empty-canvas gestures
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:191 (createPickerSelectTool)
- scenario: Mount createPickerSelectTool on a dispatcher with its supported omitted classifyTarget option and supply pickEvery, which returns an empty array off nodes. Node selection works via select.pick, but clicking empty canvas never clears the selection and dragging empty canvas never starts a marquee. Both bindings require a body class of 'empty', which the tool's picker never supplies to the dispatcher. The host-facing docs promise these gestures without explaining the extra wiring.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/selectionContributions.ts
- size: function
- cause: empty gestures require a classifier distinct from the tool's picker
- confidence: sure

## Double-click can enter the group under the release instead of the group pressed
- where: packages/editing/src/tools/select/groupEntry.ts:30 (createGroupEntryContribution)
- scenario: Double-click just inside group A beside group B and drift two pixels across the boundary on the second release. The recognizer matches with the press's body classification but the event's world point is the release. The entry action picks at that point and can enter B even though both presses selected A.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/group/enterGroup.ts, packages/gestures/src/recognizer/pressFacts.ts, packages/routing/src/interactions/dispatcher/inputFacts.ts
- size: function
- cause: press target classification is paired with release coordinates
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
