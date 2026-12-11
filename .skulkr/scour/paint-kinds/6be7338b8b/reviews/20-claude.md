## The mesh kind's `toSvg` throws on a mesh whose lists are missing, which `colorOf` and `stopsOf` tolerate
- where: packages/paint-kinds/src/meshKind.ts:28 (meshGradientKind.toSvg)
- scenario: a document holds `{ kind: 'mesh-gradient' }` with `patches` missing, or a patch with no `colors`/`points` array (the case `drawnPatches` exists for: "a mesh read from a document with its lists missing"). `colorOf` and `stopsOf` filter through `drawnPatches` and return `undefined`/`[]`, and the renderer draws nothing. But `toSvg` hands the raw paint to `meshGradientXml`, which runs `mesh.patches.map(...)` and `patch.points.map`/`patch.colors.join`, so exporting that document to SVG throws a TypeError. The same paint is also exported with patches the renderer skips (`isValidPatch` false), so the SVG shows patches the canvas never drew. `toSvg` should pass `{ ...mesh, patches: drawnPatches(mesh) }` as `stopsOf` does.
- evidence: read (meshKind.ts lines 25–33; meshGradientXml in packages/renderer/src/meshPaint/meshPaint.ts:314–329)
- severity: medium
- fix: packages/paint-kinds/src/meshKind.ts
- size: line
- cause: tolerance applied in two slots, not the third
- confidence: sure

## A loader disposer that outlives `_reseedPaintKinds` deletes the reseeded loader's count
- where: packages/paint-kinds/src/paintKinds.ts:187 (registerPaintKindLoader's disposer)
- scenario: a test registers a loader for `mesh-gradient` (or any id that also has a reseeded loader), then `_resetPaintKindsForTests()` runs, and the test's teardown then calls the old disposer. `LOADER_COUNTS.clear()` followed by `seed()` sets the count to 1 for the built-in loader. The old disposer computes `1 - 1 = 0` and deletes the entry, or, for an id the reseed did not restore, `undefined - 1 = NaN` and then deletes it. Either way, after the first case `getPaintKind('mesh-gradient')` no longer starts the built-in loader, and the next test sees mesh never load. The disposer should be a no-op for a loader the reset already dropped (for example, a generation counter checked in the disposer).
- evidence: read
- severity: low
- size: function
- cause: disposer not tied to the registry generation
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

<!-- done: 2 findings, files read: 13 -->
