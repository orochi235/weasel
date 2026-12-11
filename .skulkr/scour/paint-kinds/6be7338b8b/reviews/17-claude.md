# Findings: paint-kinds

## A loader disposer run after `_reseedPaintKinds` deletes the reseeded loader's count, so `getPaintKind` stops starting that load
- where: packages/paint-kinds/src/paintKinds.ts:203 (registerPaintKindLoader disposer)
- scenario: a test declares `registerPaintKindLoader('mesh-gradient', …)` (or holds any loader disposer for an id the seed also declares), `_resetPaintKindsForTests()` runs, and the test then calls the stale disposer. `LOADER_COUNTS` was cleared and reseeded to 1 for `mesh-gradient`; the stale disposer computes `LOADER_COUNTS.get(id)! - 1` = 0 and deletes the entry, even though the reseeded built-in loader is still live in the renderer. A later `getPaintKind('mesh-gradient')` misses and no longer starts the load, so mesh paints stay unknown for the rest of the file. For an id the reseed did not declare, `get` is undefined and the arithmetic yields NaN (harmless delete). Should: a disposer from before a reset should not touch counts made after it (e.g. a reset generation checked in the disposer, or tracking live loader tokens per id instead of a count).
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKinds.ts
- size: function
- cause: count keyed by id outlives reset; stale disposer unaware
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

<!-- done: 1 findings, files read: 13 -->
