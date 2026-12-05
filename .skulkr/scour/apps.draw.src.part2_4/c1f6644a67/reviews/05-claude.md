## A rotated path with a document-space gradient or pattern exports with the paint turned by the element's rotation
- where: apps/draw/src/svgInterop.ts:205 (objToSvgNode)
- scenario: a rect with a linear gradient whose `units` is unset or `'world'` (document space; `paintToLocalUnits` in `pathObj` leaves it as is), rotated 45°. `objToSvgNode` writes `node.rotation = o.rotation`, so the serializer emits `transform="rotate(…)"` on the `<path>` and the gradient turns with it. The canvas holds a document-space paint still. `@weasel-js/svg`'s own `leafOnOutline` (packages/svg/src/fromKit.ts:155-167) handles exactly this case: it bakes the rotation into the geometry when `heldStill(fill|stroke)`, "A rotation written on the element would turn a document-space paint with it". The app's path arm reimplements that lowering and skips the check, so the same question gets two answers. Stroke paints are affected the same way.
- evidence: read
- severity: medium
- fix: apps/draw/src/svgInterop.ts (build the path node through `svgLeafFromKit({ path, fill, stroke }, o)` with the path in the pose box, or the equivalent bake)
- size: function
- cause: hand-rolled path lowering duplicating leafOnOutline without the document-space bake
- confidence: likely

## Export warnings from the scene walk bypass `SceneToSvgOptions.onWarn` and go to console.warn
- where: apps/draw/src/svgInterop.ts:337 (sceneToSvgNodes), apps/draw/src/svgExport.ts:259 (sceneToSvgString)
- scenario: exporting a scene with a node whose stroke has `vertexColors`, or a node drawn by an app painter whose text/image/shader commands SVG can't hold. `svgNodesFromKit` reports these through its `onWarn` option, and falls back to `console.warn` when it gets none. `sceneToSvgNodes` takes no `onWarn` and passes none, so `sceneToSvgString`'s caller, whose `onWarn` is documented as "Told what the SVG cannot carry the way the canvas draws it", never hears about these losses. Only the serializer's warnings reach it.
- evidence: read
- severity: medium
- fix: apps/draw/src/svgInterop.ts, apps/draw/src/svgExport.ts
- size: line
- cause: option not threaded to the walk
- confidence: sure

## A failed paint/font load in a selection or clipboard export goes unreported
- where: apps/draw/src/svgExport.ts:221 (serializeWarm), apps/draw/src/svgExport.ts:296 (selectionToSvgString)
- scenario: copy a selection that uses a lazily loaded paint kind or a face whose load fails. `selectionToSvgString` passes no `onWarn`, so `serializeWarm`'s `catch` calls `opts.onWarn?.(…)` on undefined, and the failure disappears. The SVG goes on the clipboard without that def and nothing says why.
- evidence: read
- severity: low
- size: line
- cause: catch reports only through an optional callback
- confidence: sure

## A `wd:corners` entry with a huge index allocates without bound
- where: apps/draw/src/svgCorners.ts:40 (parseCorners)
- scenario: a file with `wd:corners="100000000:round:4"` (any integer index passes the check). `while (out.length < index) out.push(null)` pushes 1e8 nulls before `pathWithCorners` compares bounds and can reject it, so import hangs or runs out of memory. The index is never checked against the anchor count of `corner-anchors`. An empty index (`":round:4"`) also passes, because `Number('')` is 0.
- evidence: read
- severity: low
- size: line
- cause: index not bounded by the path's anchor count
- confidence: sure

## Files read
apps/draw/src/svgCorners.ts
apps/draw/src/svgEffects.ts
apps/draw/src/svgExport.ts
apps/draw/src/svgImport.ts
apps/draw/src/svgInterop.ts

<!-- done: 4 findings, files read: 5 -->
