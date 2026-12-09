# Findings: apps.draw.src.part1_2

## Pathfinder reads a path's paint without its group's inherited paint, so a result from an `inherit`-painted path loses its color
- where: apps/draw/src/booleansAdapter.ts:39 (pathPaintAt)
- scenario: drop or paste an SVG such as `<g fill="red"><circle/><rect/></g>`. `unpackSvgFiles` stores the children with `fill: 'inherit'` and the group holds the red (packages/svg/src/unpack.ts:306-310). The canvas paints them red because the painter resolves `resolveFill(d.fill, ctx.inherited.fill)` with `inheritedPaintIn(scene, node)` (core derivedPainter.ts:114, derivedPath.ts:163). Select both and run Unite: `getPaint` → `pathPaintAt` → `pathPaintOf(node.data)` with no `inherited` argument, so `'inherit'` resolves against nothing. The kit passes that paint to `createPathNode`, which writes it explicitly, and the result draws unfilled (or in the default color) where it should be red. The fix is to pass `inheritedPaintIn(scene, node)` as the second argument, the same answer the painter gives.
- evidence: read
- severity: medium
- fix: apps/draw/src/booleansAdapter.ts
- size: line
- cause: inherited paint not passed to pathPaintOf
- confidence: likely

## A boolean result drops its source's shadow and path effect
- where: apps/draw/src/booleansAdapter.ts:56-63 (drawBooleansAdapter.createPathNode)
- scenario: give a path a drop shadow (`data.shadow`), then Unite it with another path. The comment says the result continues "that node's paint, and whatever else it carried". But `carriedData` filters out every key in `CONTENT_KEYS` (drawDocument.ts:75-78), and that set includes `shadow` and `pathEffect` along with fill and stroke. Only fill and stroke are put back, through `paint ?? {fill, stroke}`, so the result has no shadow and no path effect. The source's style is lost without any warning.
- evidence: read
- severity: low
- fix: apps/draw/src/booleansAdapter.ts
- size: line
- cause: carriedData drops style keys besides paint
- confidence: likely

## Files read
apps/draw/src/Workspace.tsx
apps/draw/src/adapterPublishers.tsx
apps/draw/src/app.css
apps/draw/src/appCommands/actions.tsx
apps/draw/src/appCommands/depSchemaAugmentation.ts
apps/draw/src/appCommands/index.ts
apps/draw/src/booleansAdapter.ts
apps/draw/src/colorMode.tsx
apps/draw/src/constraintKeys.ts
apps/draw/src/docBackground.ts
apps/draw/src/docPersistence.ts

<!-- done: 2 findings, files read: 11 -->
