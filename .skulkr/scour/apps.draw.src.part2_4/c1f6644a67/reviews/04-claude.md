## Export drops per-anchor vertex colors without telling `onWarn`
- where: apps/draw/src/svgInterop.ts:349 (sceneToSvgNodes, `leaf` hook) and apps/draw/src/svgExport.ts:247 (sceneToSvgString)
- scenario: a path whose stroke carries `vertexColors` (draw keeps them, see `releaseCompound.ts`) is exported to SVG. `svgNodesFromKit` only warns "per-anchor vertex colors are not written" when it lowers the leaf itself (`fromKit.ts:345`, `data` is null once `options.leaf` answers), and draw's `leaf` hook always answers. `svgStrokeFromKit` then drops `vertexColors` silently. On top of that `sceneToSvgNodes` passes no `onWarn` to `svgNodesFromKit`, so `SceneToSvgOptions.onWarn` ("Told what the SVG cannot carry the way the canvas draws it") never hears anything the walk warns about. The file draws a single-color stroke and the user gets no warning; they should get one through `onWarn`.
- evidence: read
- severity: low
- fix: apps/draw/src/svgInterop.ts, apps/draw/src/svgExport.ts
- size: function
- cause: custom leaf hook skips the kit's warning; onWarn not threaded into the walk
- confidence: likely

## A zero-radius corner spec on a rectangle is lost on reopen
- where: apps/draw/src/svgCorners.ts:27 (cornerAttrs) / :56 (pathWithCorners)
- scenario: a 4-anchor axis-aligned polygon with a corner spec whose radius is 0 (withCorner keeps a zero radius as a spec, "keeps the shape and cuts nothing") is saved. `cornerAttrs` writes `wd:corners` because the spec is non-null, but the expanded `d` is the plain rectangle. On parse, `polygonToRectIfAxisAligned` (`packages/svg/src/lowerLeaf.ts:128`) turns it into a `RectPath`, and `pathWithCorners` returns `drawn` because `drawn.kind !== 'polygon'`. The editable corner spec is gone. It should reopen as the polygon with its corners, or `cornerAttrs` should not write specs that cannot come back.
- evidence: read
- severity: low
- size: function
- cause: rect detection on import beats the polygon-only corner restore
- confidence: likely

## Files read
apps/draw/src/svgCorners.ts
apps/draw/src/svgEffects.ts
apps/draw/src/svgExport.ts
apps/draw/src/svgImport.ts
apps/draw/src/svgInterop.ts

<!-- done: 2 findings, files read: 5 -->
