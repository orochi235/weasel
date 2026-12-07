## A pending eyedropper sample calls the consumer after unmount
- where: packages/editing/src/tools/eyedropper/useEyedropperTool.ts:89 (useEyedropperTool)
- scenario: Pick via an asynchronous color source and unmount the tool before the read resolves. With no subsequent pick, the ticket stays current and the callback can still apply the color to external state after its canvas was closed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending tickets survive tool teardown
- confidence: sure

## A cross-realm color read delivers a Promise to the eyedropper callback
- where: packages/editing/src/tools/eyedropper/useEyedropperTool.ts:90 (useEyedropperTool)
- scenario: A same-origin iframe supplies a color source returning its own realm's Promise for "#123456". The Promise fails the instanceof check and onPick receives the Promise object instead of its resolved string.
- evidence: read
- severity: low
- fix:
- size: line
- cause: realm-specific Promise recognition
- confidence: sure

## Polygon and star tool docs give the wrong default drag origin
- where: packages/editing/src/tools/polygon/usePolygonTool.tsx:39 (createPolygonTool)
- scenario: Following the polygon or star docs, press at the intended center and drag with no modifiers. The normal insert binding draws from the corner, and the documented center behavior requires Alt.
- evidence: read
- severity: low
- fix: packages/editing/src/tools/star/useStarTool.tsx
- size: line
- cause: public descriptions predate corner-by-default insertion
- confidence: sure

## Bare-adapter silhouette picking rejects visible strokes outside the pose box
- where: packages/editing/src/tools/select/adapterPointQuery.ts:29 (adapterPointQuery)
- scenario: Use silhouette picking with its default tolerance of zero and a rectangle at x=0 with a 20-unit stroke. Clicking at x=-5 halfway down its left side is visibly on the stroke, but the AABB pre-test returns false before the stroke-aware hit test runs. The same pre-test can reject the stroke of a derived connector outside its path box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: broad phase pads by tolerance only
- confidence: sure

## Ambient first-touch drag can move or duplicate a different object from the one pressed
- where: packages/editing/src/tools/select/selectionContributions.ts:103 (selectionMoveBindings)
- scenario: Select A, switch to the click-only Eyedropper, then drag unselected B with the ambient move contribution installed. Eyedropper never runs select.pick, but the unselected-body binding starts move against the current operands, moving A. Alt-drag likewise clones A through cloneUnselected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ambient binding assumes the active tool selected the press target
- confidence: sure

## The documented order-independent picker changes the winner when its results are reordered
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:20 (UseSelectToolOptions)
- scenario: Supply a bare adapter without compareZ or getZIndex and a pickEvery returning two overlapping root IDs. Returning [A, B] selects B and returning [B, A] selects A, although the documented callback contract says the order does not matter.
- evidence: read
- severity: low
- fix:
- size: line
- cause: topmostOf uses hit order as its fallback depth signal
- confidence: sure

## The bare-adapter point query misses the visible ends of a rotated shape
- where: packages/editing/src/tools/select/adapterPointQuery.ts:27 (adapterPointQuery)
- scenario: Give the default adapter picker a 100-by-10 rectangle turned a quarter turn about its center. A point near either visible end is outside the original 100-by-10 box, so it misses even in silhouette mode. The pre-test needs the bounds of the turned shape.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pose bounds are read without the rotation or affine frame
- confidence: sure

## The bare-adapter range query ignores the parallax camera used by point picks
- where: packages/editing/src/tools/select/useSelectTool.ts:36 (adapterBetween)
- scenario: Use getView and a parallax layer. Pan until a parallax shape paints between two ordinary shapes while its unprojected center lies outside their box. The shape is individually pickable at its painted location, but a range between the ordinary shapes skips it. The reverse arrangement can include a shape painted outside the range.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/centersBetween.ts
- size: function
- cause: range boxes are compared across layer coordinate planes
- confidence: sure

## A range can select a child completely hidden by its group's clip
- where: packages/editing/src/tools/select/useSelectTool.ts:40 (adapterBetween)
- scenario: In an entered clipped group, click one visible child and range-click another. A sibling whose center is inside the spanning box but whose entire shape is outside the clip is included in the range. Point picking cannot reach that sibling. The default range delegates to centersBetween, whose clip predicate admits every candidate, and rangeAmong only filters by tree position.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/centersBetween.ts
- size: function
- cause: range walk ignores clip coverage
- confidence: sure

## Reusing a select tool across canvases shares their deferred clicks
- where: packages/editing/src/tools/select/usePickerSelectTool.ts:225 (createPickerSelectTool)
- scenario: Install the same created tool in two canvases with independent selections. Use two pointers to press a selected member of a multi-selection in each canvas, then release the first pointer. The second press replaced the shared deferral, so the first release applies the other canvas's ID to its own selection and the second release has no deferral left.
- evidence: read
- severity: low
- fix: packages/editing/src/tools/select/collapseDeferred.ts
- size: design
- cause: deferred click state belongs to the reusable tool definition
- confidence: likely

## Losing the pointer dependency leaves the follower subscribed to the previous store
- where: packages/editing/src/tools/shared/pointerFollower.ts:20 (createPointerFollower)
- scenario: A follow call attaches to a pointer store, then a later call receives undefined because the next invocation has no pointer dep. The helper still returns the previous store and calls onMove for its updates. The pen trail, for example, then reads the old store's location after updating to the new dependencies.
- evidence: read
- severity: low
- fix:
- size: line
- cause: undefined is treated as an unchanged pointer source
- confidence: sure

## Centered polygon and star drags lose their advertised count controls while Alt is held
- where: packages/editing/src/tools/polygon/usePolygonTool.tsx:99 (createPolygonTool)
- scenario: While drawing a centered polygon or star with Alt held, scroll or press Up to add a side or point. Both count bindings reject a held Alt modifier, although the tools advertise those controls mid-drag. Releasing Alt to use them switches the preview to corner mode.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/star/useStarTool.tsx
- size: line
- cause: count bindings require an unmodified event during a modifier-driven drag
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
