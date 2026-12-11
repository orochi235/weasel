## Mesh `toSvg` throws on the malformed meshes `colorOf` and `stopsOf` were written to tolerate
- where: packages/paint-kinds/src/meshKind.ts:29 (meshGradientKind.toSvg)
- scenario: a document holds a mesh paint with `patches` missing, or a patch with no `points`/`colors` array (the "mesh read from a document with its lists missing" that `drawnPatches` exists for). `colorOf` and `stopsOf` filter through `drawnPatches` and answer, but `toSvg` hands the raw paint to `meshGradientXml`. That function calls `mesh.patches.map` and `patch.points.map`, so the SVG export throws a TypeError. It should write only the patches the renderer draws, as the other slots do. A patch that is an array but fails `isValidPatch` (a wrong point count) is still written to SVG even though the renderer skips it. Export and render disagree.
- evidence: read (meshKind.ts and renderer/src/meshPaint/meshPaint.ts:314-329)
- severity: medium
- fix: packages/paint-kinds/src/meshKind.ts
- size: line
- cause: one slot skips the `drawnPatches` filter
- confidence: sure

## The lazy built-in mesh kind never appears in the editor's kind lists until something else loads it
- where: packages/paint-kinds/src/paintKinds.ts:218-236 (listPaintKinds, listGradientKinds)
- scenario: an app uses `PaintInput`/`GradientEditor` and does not import `@weasel-js/paint-kinds/mesh`. The lists read only `KINDS`, and only a lookup by id (`getPaintKind`) starts a declared loader. `mesh-gradient` is therefore absent from `usePaintKinds()`/`useGradientKinds()`, so the kind bar has no Mesh segment and the user can never switch a paint to mesh. Mesh appears only once a document already holds a mesh paint, or something calls `warmPaintKinds`. The package doc says the registry lists "every kind" and that mesh "loads on first use", but nothing in the list path can ever be that first use. Expected: a kind with a loader is offered (or its load is started) when the kinds are listed.
- evidence: read (paintKinds.ts; ui GradientEditor.tsx:92 and PaintInput.tsx:155 build their bars from these hooks; no caller warms mesh)
- severity: medium
- fix: packages/paint-kinds/src/paintKinds.ts, packages/paint-kinds/src/usePaintKinds.ts
- size: function
- cause: the list readers never consult `LOADER_COUNTS`
- confidence: likely

## A loader disposer from before a reseed decrements the new loader's count and silences its lazy load
- where: packages/paint-kinds/src/paintKinds.ts:192-199 (registerPaintKindLoader disposer) with :268-272 (_reseedPaintKinds)
- scenario: a test registers a loader for `mesh-gradient` (or keeps the built-in one's disposer), then calls `_resetPaintKindsForTests()`. That clears `LOADER_COUNTS`, and `seed()` sets the count back to 1 for the new built-in loader. The test then calls the old disposer. `LOADER_COUNTS.get(id)! - 1` reaches 0 and deletes the id, so `getPaintKind('mesh-gradient')` stops starting the live loader, and mesh never loads for the rest of the file. For an id with no new loader, `undefined - 1` is NaN, which only works because NaN > 0 is false. The count duplicates the renderer's `LOADERS` stack, which already answers the question (`isPaintKindKnown`/`LOADERS.has`).
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKinds.ts
- size: function
- cause: a hand-kept count duplicating the renderer's loader stack, not tied to the generation it came from
- confidence: likely

## Files read
packages/paint-kinds/src/icons.gen.ts
packages/paint-kinds/src/icons.table.ts
packages/paint-kinds/src/index.ts
packages/paint-kinds/src/mesh.ts
packages/paint-kinds/src/meshKind.ts
packages/paint-kinds/src/meshKindLazy.ts
packages/paint-kinds/src/paintKindEntry.ts
packages/paint-kinds/src/paintKinds.ts
packages/paint-kinds/src/react.ts
packages/paint-kinds/src/svgNative.ts
packages/paint-kinds/src/test-seams.ts
packages/paint-kinds/src/tileSvg.ts
packages/paint-kinds/src/usePaintKinds.ts
<!-- done: 3 findings, files read: 13 -->
