## Pathfinder reads an inheriting path's paint as none: `pathPaintAt` resolves `'inherit'` with no inherited paint
- where: apps/draw/src/booleansAdapter.ts:35 (pathPaintAt)
- scenario: Import an SVG such as `<g fill="red"><path d="…"/><path d="…"/></g>`. The svg importer puts the paint on the group and gives each child path `fill: 'inherit'` (packages/svg/src/groupPaint.ts). Select the two paths and run a Pathfinder op. The adapter's `getPaint` returns `pathPaintOf(node.data)` with no `inherited` argument, so `resolveFill('inherit', undefined)` reads each operand as unfilled. Results: Merge's fill key (packages/editing/src/booleans/booleans.ts:190) sees no shared fill. The `'unfilled'`/`'include'` stroke modes (operands.ts:71) treat the operands as stroke-only. The preview (pathfinder/action.tsx:82) and any committed piece whose `paint` the kit passes into `createPathNode` get fill none, so a red shape turns into an unfilled result. It should pass the paint the node inherits, as the painters do with `ctx.inherited` (shapePainter.ts:65), e.g. `pathPaintOf(node.data, inheritedPaintIn(scene, node))`.
- evidence: read
- severity: medium
- fix: apps/draw/src/booleansAdapter.ts
- size: line
- cause: inherited paint not supplied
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

<!-- done: 1 findings, files read: 11 -->
