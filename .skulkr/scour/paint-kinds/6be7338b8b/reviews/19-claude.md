## mesh `toSvg` serializes the raw patch list, while `colorOf`/`stopsOf` (and the renderer) use only the valid patches
- where: packages/paint-kinds/src/meshKind.ts:30 (meshGradientKind.toSvg)
- scenario: a mesh-gradient paint read from a document with `patches` missing, or with a patch lacking `points`/`colors`, or with a patch `isValidPatch` rejects. `colorOf`/`stopsOf` go through `drawnPatches` and tolerate it, but `toSvg` hands the unfiltered mesh to `meshGradientXml`, which does `mesh.patches.map(...)` and `patch.points.map(...)`. So SVG export throws a TypeError for missing lists. For an invalid-but-array patch, it writes a `wzl:patch` the canvas never drew, so the exported file differs from what was on screen. It should serialize `{ ...mesh, patches: drawnPatches(mesh) }`, as `stopsOf` does. These are two answers to "which patches does this mesh hold".
- evidence: read (meshGradientXml at packages/renderer/src/meshPaint/meshPaint.ts:314)
- severity: medium
- fix: packages/paint-kinds/src/meshKind.ts
- size: line
- cause: toSvg skips the drawnPatches filter
- confidence: sure

## Gradient `colorOf` picks the last of tied lowest stops even when that offset is above 0, where the first of them is painted
- where: packages/paint-kinds/src/paintKinds.ts:98 (firstStop)
- scenario: stops `[{offset:0.3,color:red},{offset:0.3,color:blue},{offset:1,color:white}]`. The ramp is sorted stably and padded before its first stop, so `[0, 0.3)` paints red (the first written). `firstStop` uses `<=` and returns blue. So the fallback swatch and the SVG fallback color (`colorOf`) show a color that is not the gradient's start. The "last written" rule only holds when the tie sits at offset 0.
- evidence: read
- severity: low
- size: line
- cause: tie rule ignores offset > 0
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
